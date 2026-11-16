import type { TFile, Vault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import {
  deckSearchQuery,
  fetchNotesByIds,
  fetchNotesByIdMap,
  withDeckNames,
} from "src/services/anki/read";
import {
  createSyncScope,
  type SyncScope,
} from "src/services/commands/sync/scope";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import {
  planAnkiDeletions,
  type PlannedDeletions,
} from "src/services/commands/sync/deletions";
import {
  planBlockIdFills,
  type BlockIdFill,
} from "src/services/commands/sync/fill";
import { planDeck } from "src/services/commands/sync/decks";
import { decideMissingFile } from "src/services/commands/sync/scan";
import { isNoteSkipped } from "src/services/commands/sync/scope";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";
import type { PlannedImport } from "src/services/commands/sync/import";
import {
  addDeckPlan,
  emptyOperations,
  importReportFor,
  type PlannedOperations,
} from "src/services/commands/sync/operations";
import {
  blockedModelsFor,
  recordBlockedModel,
} from "src/services/commands/sync/scan";
import type { NotePack } from "src/services/notes/packs";
import { buildYamlNoteFields } from "src/services/notes/fields";
import { noteMediaNames } from "src/services/notes/media-hash";
import {
  deckForPath,
  defaultDeckName,
  duplicateNoteIds,
  type ScanProgress,
} from "src/services/vault/vault";

function contentReaderFor(vault: Vault, fills: readonly BlockIdFill[]) {
  const filled = new Map(fills.map((fill) => [fill.path, fill.preview]));
  return async (file: TFile): Promise<string> =>
    filled.get(file.path) ?? (await vault.read(file));
}

async function notesWithoutVaultEntry(
  scope: SyncScope,
  known: ReadonlySet<number>,
): Promise<AnkiNoteInfo[]> {
  const candidate = new Set<number>();
  for (const deckName of await scope.anki.getDeckNames()) {
    const found = await scope.anki.findNotes(deckSearchQuery(deckName));
    for (const noteId of found.filter((id) => !known.has(id))) {
      candidate.add(noteId);
    }
  }
  if (candidate.size === 0) {
    return [];
  }
  return await withDeckNames(
    scope.anki,
    await fetchNotesByIds(scope.anki, [...candidate]),
  );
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
    const report = importReportFor(operations, note.deckName ?? "");
    const pack = await scope.packFor(note.modelName ?? "Unknown");
    if (pack === undefined) {
      recordBlockedModel(operations.blocked, note.modelName ?? "Unknown");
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
  forgets: number[];
  resurrectedByDeck: Map<string, AnkiNoteInfo[]>;
}

async function planMissingFiles(
  scope: SyncScope,
  notesById: ReadonlyMap<number, AnkiNoteInfo>,
): Promise<MissingFilePlan> {
  const forgotten: number[] = [];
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
    if (decideMissingFile(note, record) === "RESURRECT") {
      resurrected.push(note);
    } else {
      forgotten.push(noteId);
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
  return { forgets: forgotten, resurrectedByDeck };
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
  readonly deletions: PlannedDeletions;
  readonly duplicates: SyncReport["duplicates"];
  readonly invalidFiles: SyncReport["invalidFiles"];
  readonly operations: PlannedOperations;
  readonly outsideRoot: number;
}

function reportFor(inputs: SyncReportInputs): SyncReport {
  const { deletions, duplicates, invalidFiles, operations, outsideRoot } =
    inputs;
  return {
    decks: operations.decks.map((deck) => deck.report),
    deleted: deletions.deletions.filter((item) => item.path !== null).length,
    duplicated: duplicates.length,
    duplicates,
    enrolled: operations.enrollments.length,
    invalid: invalidFiles.length,
    invalidFiles,
    outsideRoot,
    purgedRecords: deletions.purgedRecords + operations.purgedFromMissing,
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
  const notesById = await fetchNotesByIdMap(
    scope.anki,
    plannedNoteIds(scope, settings),
  );
  const missing = await planMissingFiles(scope, notesById);
  const operations = emptyOperations();
  await planPlannedDecks(scope, notesById, missing, operations);
  await planImports(
    scope,
    new Set(plannedNoteIds(scope, scope.settings)),
    operations,
  );
  operations.forgets.push(...missing.forgets);
  operations.purgedFromMissing += missing.forgets.length;
  const deletions = await planAnkiDeletions(
    scope,
    new Set(notesById.keys()),
    new Set(operations.forgets),
  );
  return {
    blockIdFills,
    blockedModels: blockedModelsFor(operations.blocked),
    decks: operations.decks,
    deletions: deletions.deletions,
    enrollments: operations.enrollments,
    forgets: operations.forgets,
    imports: operations.imports,
    report: reportFor({
      deletions,
      duplicates: duplicateNoteIds(scope.scan.tracked),
      invalidFiles: scope.scan.invalidFiles,
      operations,
      outsideRoot: scope.scan.outsideRoot.size,
    }),
    untrackedMedia: [...new Set(operations.untrackedMedia)],
  };
}
