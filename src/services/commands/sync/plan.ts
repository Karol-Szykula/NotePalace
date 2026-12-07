import type { Vault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import {
  deckSearchQuery,
  fetchNotesByIds,
  withDeckNames,
} from "src/services/anki/read";
import {
  createSyncScope,
  type SyncScope,
} from "src/services/commands/sync/scope";
import { isNoteInDeckScope } from "src/services/commands/sync/deck-scope";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import {
  planVaultDeletions,
  type PlannedNoteDeletion,
  type PlannedVaultDeletion,
} from "src/services/commands/sync/deletions";
import { planBlockIdFills } from "src/services/commands/sync/fill";
import { planDeck } from "src/services/commands/sync/decks";
import { decideMissingFile, noteFront } from "src/services/commands/sync/scan";
import { isNoteSkipped } from "src/services/commands/sync/scope";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";
import type { PlannedImport } from "src/services/commands/sync/import";
import {
  addDeckPlan,
  deckReportFor,
  emptyOperations,
  type PlannedOperations,
} from "src/services/commands/sync/operations";
import { planExports } from "src/services/commands/sync/exports";
import { contentReaderFor } from "src/services/commands/sync/content-reader";
import {
  blockedModelsFor,
  recordBlockedNote,
} from "src/services/commands/sync/scan";
import { isPackCompatible, type NotePack } from "src/services/notes/packs";
import { buildYamlNoteFields } from "src/services/notes/fields";
import { noteMediaNames } from "src/services/notes/media-hash";
import {
  deckForPath,
  defaultDeckName,
  duplicateNoteIds,
  type ScanProgress,
} from "src/services/vault/vault";

async function noteIdsInAllDecks(anki: Anki): Promise<number[]> {
  const deckNames = await anki.getDeckNames();
  const notesByDeck = await Promise.all(
    deckNames.map((deckName) => anki.findNotes(deckSearchQuery(deckName))),
  );
  return notesByDeck.flat();
}

async function noteIdsInScope(scope: SyncScope): Promise<ReadonlySet<number>> {
  if (scope.deckScope !== null) {
    return scope.deckScope.noteIds;
  }
  return new Set(await noteIdsInAllDecks(scope.anki));
}

function unknownNoteIds(
  noteIds: Iterable<number>,
  known: ReadonlySet<number>,
): number[] {
  return [...noteIds].filter((noteId) => !known.has(noteId));
}

async function loadNotesByIds(
  anki: Anki,
  noteIds: readonly number[],
): Promise<AnkiNoteInfo[]> {
  if (noteIds.length === 0) {
    return [];
  }
  return await withDeckNames(anki, await fetchNotesByIds(anki, [...noteIds]));
}

async function notesWithoutVaultEntry(
  scope: SyncScope,
  known: ReadonlySet<number>,
): Promise<AnkiNoteInfo[]> {
  const noteIds = await noteIdsInScope(scope);
  return await loadNotesByIds(scope.anki, unknownNoteIds(noteIds, known));
}

function plannedImportFor(note: AnkiNoteInfo, pack: NotePack): PlannedImport {
  return {
    deckName: note.deckName ?? "",
    fields: buildYamlNoteFields(note, pack.mapping),
    mediaNames: noteMediaNames(note),
    mod: note.mod ?? 0,
    model: note.modelName ?? "Unknown",
    noteId: note.noteId,
  };
}

async function planImports(
  scope: SyncScope,
  known: ReadonlySet<number>,
  operations: PlannedOperations,
): Promise<void> {
  if (!scope.settings.isImportNewNotesEnabled) {
    return;
  }
  for (const note of await notesWithoutVaultEntry(scope, known)) {
    const report = deckReportFor(operations, note.deckName ?? "");
    const pack = await scope.packFor(note.modelName ?? "Unknown");
    if (
      pack === undefined ||
      !isPackCompatible(pack, Object.keys(note.fields))
    ) {
      recordBlockedNote(operations.blocked, note);
      report.skippedUnmapped += 1;
      continue;
    }
    const planned = plannedImportFor(note, pack);
    report.created += 1;
    operations.imports.push(planned);
  }
}

function plannedNoteIds(scope: SyncScope, settings: ISettings): number[] {
  return [
    ...new Set([
      ...scope.scan.tracked.keys(),
      ...Object.keys(settings.noteLifecycle).map(Number),
    ]),
  ];
}

function trackedIdsByDeck(scope: SyncScope): Map<string, number[]> {
  const byDeck = new Map<string, number[]>();
  for (const [noteId, entry] of scope.scan.tracked) {
    if (!isNoteInDeckScope(scope.deckScope, noteId)) {
      continue;
    }
    const path = entry.paths[0];
    if (path === undefined) {
      continue;
    }
    const deckName = deckForPath(path);
    byDeck.set(deckName, [...(byDeck.get(deckName) ?? []), noteId]);
  }
  return byDeck;
}

interface MissingFilePlan {
  noteDeletions: PlannedNoteDeletion[];
  resurrectedByDeck: Map<string, AnkiNoteInfo[]>;
}

async function planMissingFiles(
  scope: SyncScope,
  notesById: ReadonlyMap<number, AnkiNoteInfo>,
): Promise<MissingFilePlan> {
  const noteDeletions: PlannedNoteDeletion[] = [];
  const resurrected: AnkiNoteInfo[] = [];
  for (const [key, record] of Object.entries(scope.settings.noteLifecycle)) {
    const noteId = Number(key);
    if (scope.scan.tracked.has(noteId) || isNoteSkipped(scope, noteId)) {
      continue;
    }
    const note = notesById.get(noteId);
    if (note === undefined) {
      continue;
    }
    if (!isNoteInDeckScope(scope.deckScope, noteId)) {
      continue;
    }
    if (decideMissingFile(note, record) === "RESURRECT") {
      resurrected.push(note);
    } else {
      noteDeletions.push({ front: noteFront(note), noteId });
    }
  }
  const resurrectedWithDecks = await withDeckNames(scope.anki, resurrected);
  const resurrectedByDeck = new Map<string, AnkiNoteInfo[]>();
  for (const note of resurrectedWithDecks) {
    const deckName = note.deckName ?? defaultDeckName;
    resurrectedByDeck.set(deckName, [
      ...(resurrectedByDeck.get(deckName) ?? []),
      note,
    ]);
  }
  return { noteDeletions, resurrectedByDeck };
}

async function planPlannedDecks(
  scope: SyncScope,
  notesById: ReadonlyMap<number, AnkiNoteInfo>,
  missing: MissingFilePlan,
  operations: PlannedOperations,
): Promise<void> {
  const trackedByDeck = trackedIdsByDeck(scope);
  const deckNames = new Set([
    ...trackedByDeck.keys(),
    ...missing.resurrectedByDeck.keys(),
  ]);
  for (const deckName of deckNames) {
    addDeckPlan(
      operations,
      await planDeck({
        deckName,
        notesById,
        resurrected: missing.resurrectedByDeck.get(deckName) ?? [],
        scope,
        trackedIds: trackedByDeck.get(deckName) ?? [],
      }),
    );
  }
}

interface SyncReportInputs {
  readonly duplicates: SyncReport["duplicates"];
  readonly invalidFiles: SyncReport["invalidFiles"];
  readonly noteDeletions: readonly PlannedNoteDeletion[];
  readonly operations: PlannedOperations;
  readonly outsideRoot: number;
  readonly vaultDeletions: readonly PlannedVaultDeletion[];
}

function reportFor(inputs: SyncReportInputs): SyncReport {
  const {
    duplicates,
    invalidFiles,
    noteDeletions,
    operations,
    outsideRoot,
    vaultDeletions,
  } = inputs;
  return {
    decks: operations.deckReports,
    deleted:
      vaultDeletions.filter((item) => item.path !== null).length +
      noteDeletions.length,
    duplicated: duplicates.length,
    duplicates,
    enrolled: operations.enrollments.length,
    invalid: invalidFiles.length,
    invalidFiles,
    outsideRoot,
    purgedRecords: vaultDeletions.length + operations.purgedFromMissing,
  };
}

export async function planSync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
  onScanned?: ScanProgress,
): Promise<SyncPlan> {
  const blockIdFills = await planBlockIdFills(vault, settings, yaml);
  const scope = await createSyncScope({
    anki,
    contentReader: contentReaderFor(vault, blockIdFills),
    onScanned,
    settings,
    vault,
    yaml,
  });
  const plannedIds = plannedNoteIds(scope, settings);
  const notes = await fetchNotesByIds(scope.anki, plannedIds);
  const notesWithDecks =
    scope.deckScope === null ? notes : await withDeckNames(scope.anki, notes);
  const notesById = new Map(notesWithDecks.map((note) => [note.noteId, note]));
  const missing = await planMissingFiles(scope, notesById);
  const operations = emptyOperations();
  await planPlannedDecks(scope, notesById, missing, operations);
  await planImports(
    scope,
    new Set(plannedNoteIds(scope, scope.settings)),
    operations,
  );
  await planExports(scope, operations);
  operations.purgedFromMissing += missing.noteDeletions.length;
  const noteDeletions = [...missing.noteDeletions, ...operations.noteDeletions];
  const vaultDeletions = await planVaultDeletions(
    scope,
    new Set(notesById.keys()),
  );
  return {
    blockIdFills,
    blockedModels: blockedModelsFor(operations.blocked),
    conflicts: operations.conflicts,
    enrollments: operations.enrollments,
    exports: operations.exports,
    imports: operations.imports,
    noteDeletions,
    pushes: operations.pushes,
    report: reportFor({
      duplicates: duplicateNoteIds(scope.scan.tracked),
      invalidFiles: scope.scan.invalidFiles,
      noteDeletions,
      operations,
      outsideRoot: scope.scan.outsideRoot.size,
      vaultDeletions,
    }),
    untrackedMedia: [...new Set(operations.untrackedMedia)],
    vaultDeletions,
  };
}
