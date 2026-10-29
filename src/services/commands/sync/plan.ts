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
import {
  planDeck,
  type DeckPlan,
  type PlannedDeck,
} from "src/services/commands/sync/decks";
import {
  decideMissingFile,
  type PlannedEnrollment,
} from "src/services/commands/sync/scan";
import { isNoteSkipped } from "src/services/commands/sync/scope";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  emptyDeckReport,
  type SyncDeckReport,
  type SyncReport,
} from "src/services/commands/sync/report";
import type { PlannedImport } from "src/services/commands/sync/import";
import { buildYamlNoteFields } from "src/services/notes/fields";
import { noteMediaNames } from "src/services/notes/media-hash";
import {
  deckForPath,
  defaultDeckName,
  duplicateNoteIds,
} from "src/services/vault/vault";

interface PlannedOperations {
  decks: PlannedDeck[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  imports: PlannedImport[];
  purgedFromMissing: number;
  untrackedMedia: number[];
}

function contentReaderFor(vault: Vault, fills: readonly BlockIdFill[]) {
  const filled = new Map(fills.map((fill) => [fill.path, fill.preview]));
  return async (file: TFile): Promise<string> =>
    filled.get(file.path) ?? (await vault.read(file));
}

function emptyOperations(): PlannedOperations {
  return {
    decks: [],
    enrollments: [],
    forgets: [],
    imports: [],
    purgedFromMissing: 0,
    untrackedMedia: [],
  };
}

function addDeckPlan(operations: PlannedOperations, plan: DeckPlan): void {
  operations.decks.push(plan.planned);
  operations.enrollments.push(...plan.enrollments);
  operations.forgets.push(...plan.forgets);
  operations.purgedFromMissing += plan.purged;
  operations.untrackedMedia.push(...plan.untrackedMedia);
}

function importReportFor(
  operations: PlannedOperations,
  deckName: string,
): SyncDeckReport {
  const existing = operations.decks.find((deck) => deck.deckName === deckName);
  if (existing !== undefined) {
    return existing.report;
  }
  const report = emptyDeckReport(deckName);
  operations.decks.push({ deckName, pushes: [], report });
  return report;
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

async function plannedImportFor(
  scope: SyncScope,
  note: AnkiNoteInfo,
): Promise<PlannedImport | null> {
  const pack = await scope.packFor(note.modelName ?? "Unknown");
  const fields =
    pack === undefined ? null : buildYamlNoteFields(note, pack.mapping);
  if (fields === null) {
    return null;
  }
  return {
    deckName: note.deckName ?? "",
    fields,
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
    const planned = await plannedImportFor(scope, note);
    const report = importReportFor(operations, note.deckName ?? "");
    if (planned === null) {
      report.skippedUnmapped += 1;
      continue;
    }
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
): Promise<SyncPlan> {
  const blockIdFills = await planBlockIdFills(vault, settings, yaml);
  const scope = await createSyncScope({
    anki,
    contentReader: contentReaderFor(vault, blockIdFills),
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
