import type { Vault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { DeckImportSnapshot, ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import type { ExecuteImportRequest } from "src/services/commands/import/contract";
import { executeImport } from "src/services/commands/import/deck";
import { fetchDeckNotes } from "src/services/anki/read";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { packForModel } from "src/services/notes/packs";
import {
  pushNotesToAnki,
  recordSyncedBaselines,
  type PushedNote,
} from "src/services/commands/push";
import {
  findVaultNoteBlock,
  noteFileAt,
  type VaultNoteIndex,
} from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";
import {
  collectStep,
  decideMissingFile,
  enrollmentFor,
  stepForPresentNote,
  type PlannedEnrollment,
  type SyncContext,
  type SyncScope,
} from "src/services/commands/sync/scan";
import {
  emptyDeckReport,
  type SyncDeckReport,
} from "src/services/commands/sync/report";

export interface PlannedDeck {
  importRequest: ExecuteImportRequest | null;
  pushes: PushedNote[];
  report: SyncDeckReport;
  snapshot: DeckImportSnapshot;
}

interface DeckApplyScope {
  anki: Anki;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

interface DeckPlan {
  enrollments: PlannedEnrollment[];
  forgets: number[];
  liveIds: number[];
  planned: PlannedDeck;
  purged: number;
}

interface DeckScan {
  context: SyncContext;
  counts: SyncDeckReport;
  decisions: Record<number, boolean>;
  eligible: AnkiNoteInfo[];
  enrollments: PlannedEnrollment[];
  forgetIds: number[];
  purged: number;
}

function createDeckScan(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
): DeckScan {
  return {
    context: {
      anki: scope.anki,
      contentReader: scope.contentReader,
      deckIndex: scope.deckIndex,
      index: scope.index,
      ledger: { ...scope.settings.noteLifecycle },
      mediaAllocator: scope.mediaAllocator,
      pushes: [],
      settings: scope.settings,
      vault: scope.vault,
      yaml: scope.yaml,
    },
    counts: emptyDeckReport(snapshot.deckName),
    decisions: {},
    eligible: [],
    enrollments: [],
    forgetIds: [],
    purged: 0,
  };
}

function scanMissingFile(scan: DeckScan, note: AnkiNoteInfo): void {
  const record = scan.context.ledger[note.noteId];
  if (decideMissingFile(note, record) === "RESURRECT") {
    scan.eligible.push(note);
    scan.decisions[note.noteId] = true;
    return;
  }
  scan.context.ledger = Object.fromEntries(
    Object.entries(scan.context.ledger).filter(
      ([id]) => Number(id) !== note.noteId,
    ),
  );
  scan.forgetIds.push(note.noteId);
  scan.purged += 1;
}

async function scanDeckNote(
  scan: DeckScan,
  snapshot: DeckImportSnapshot,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<void> {
  const { contentReader, ledger, vault, yaml } = scan.context;
  if (ledger[note.noteId] === undefined) {
    const linked = await findVaultNoteBlock(
      vault,
      index,
      note.noteId,
      yaml,
      contentReader,
    );
    if (linked === null) {
      return;
    }
    const record = await enrollmentFor(snapshot, note, linked);
    ledger[note.noteId] = record;
    scan.enrollments.push({ noteId: note.noteId, record });
  }
  const pack = await packForModel(vault, note.modelName ?? "Unknown");
  if (pack === undefined) {
    scan.counts.skippedUnmapped += 1;
    return;
  }
  const block = await findVaultNoteBlock(
    vault,
    index,
    note.noteId,
    yaml,
    contentReader,
  );
  const file = noteFileAt(vault, index, note.noteId);
  if (file === null) {
    scanMissingFile(scan, note);
    return;
  }
  if (block === null) {
    scan.counts.missing += 1;
    return;
  }
  const step = await stepForPresentNote(scan.context, note, block, file, pack);
  collectStep(scan.counts, scan.eligible, scan.decisions, note, step);
}

function importRequestFor(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  scan: DeckScan,
): ExecuteImportRequest | null {
  if (scan.eligible.length === 0) {
    return null;
  }
  return {
    ankiWinsNoteIds: scan.eligible.map((note) => note.noteId),
    decisions: scan.decisions,
    deckName: snapshot.deckName,
    fieldMappings: snapshot.fieldMappings,
    noteLifecycle: scan.context.ledger,
    notes: scan.eligible,
    targetFolder: "",
    vaultNoteIndex: scope.index,
    previewStatuses: undefined,
  };
}

async function planDeckNotes(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  notes: AnkiNoteInfo[],
): Promise<DeckPlan> {
  const scan = createDeckScan(scope, snapshot);
  for (const note of notes) {
    await scanDeckNote(scan, snapshot, note, scope.index);
  }
  scan.counts.pushed = scan.context.pushes.length;
  scan.counts.refreshed = scan.eligible.length;
  return {
    enrollments: scan.enrollments,
    forgets: scan.forgetIds,
    liveIds: notes.map((note) => note.noteId),
    planned: {
      importRequest: importRequestFor(scope, snapshot, scan),
      pushes: scan.context.pushes,
      report: scan.counts,
      snapshot,
    },
    purged: scan.purged,
  };
}

export async function planDeck(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
): Promise<DeckPlan> {
  const notes = await fetchDeckNotes(scope.anki, snapshot.deckName);
  return planDeckNotes(scope, snapshot, notes);
}

export async function applyDeck(
  scope: DeckApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  const { anki, settings, vault, yaml } = scope;
  const { snapshot } = planned;
  settings.deckImportSnapshots[snapshot.deckName] = {
    ...snapshot,
    importedAt: Date.now(),
  };
  await pushNotesToAnki(anki, planned.pushes);
  await recordSyncedBaselines(
    anki,
    settings,
    planned.pushes.map((pushed) => ({
      hash: pushed.hash,
      noteId: pushed.source.noteId,
    })),
  );
  if (planned.importRequest === null) {
    return;
  }
  const report = await executeImport(anki, vault, planned.importRequest, yaml);
  for (const [id, mod] of Object.entries(report.syncedNotes)) {
    const noteId = Number(id);
    settings.noteLifecycle[noteId] = syncedCleanRecord(
      mod,
      report.syncedHashes[noteId] ?? "",
      Date.now(),
    );
  }
  settings.deckImportSnapshots[snapshot.deckName] = {
    ...snapshot,
    importedAt: Date.now(),
  };
}
