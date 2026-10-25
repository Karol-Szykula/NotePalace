import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { DeckImportSnapshot, ISettings } from "src/conf/settings";
import type { FieldMapping } from "src/entities/field-mapping";
import { fetchDeckNotes } from "src/services/anki/read";
import {
  buildImportExecutionRequest,
  type ExecuteImportRequest,
} from "src/services/commands/import/contract";
import { executeImport } from "src/services/commands/import/deck";
import {
  pushNotesToAnki,
  recordSyncedBaselines,
  type PushedNote,
  type SyncedBaseline,
} from "src/services/commands/push";
import {
  emptyDeckReport,
  type SyncDeckReport,
} from "src/services/commands/sync/report";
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
  isNoteSkipped,
  type SyncApplyScope,
} from "src/services/commands/sync/scope";
import {
  recordImportedHashes,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle";
import {
  findVaultNoteBlock,
  noteFileAt,
  type VaultNoteIndex,
} from "src/services/vault/vault";

export interface PlannedDeck {
  importRequest: ExecuteImportRequest | null;
  pushes: PushedNote[];
  report: SyncDeckReport;
  snapshot: DeckImportSnapshot;
}

export interface DeckPlan {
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
  fieldMappings: Record<string, FieldMapping>;
  forgetIds: number[];
  purged: number;
}

function createDeckScan(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
): DeckScan {
  return {
    context: {
      ...scope,
      ledger: { ...scope.settings.noteLifecycle },
      pushes: [],
    },
    counts: emptyDeckReport(snapshot.deckName),
    decisions: {},
    eligible: [],
    enrollments: [],
    fieldMappings: {},
    forgetIds: [],
    purged: 0,
  };
}

function withoutNote(
  ledger: Record<number, NoteLifecycleRecord>,
  noteId: number,
): Record<number, NoteLifecycleRecord> {
  return Object.fromEntries(
    Object.entries(ledger).filter(([id]) => Number(id) !== noteId),
  );
}

function forgetMissingRecord(scan: DeckScan, noteId: number): void {
  scan.context.ledger = withoutNote(scan.context.ledger, noteId);
  scan.forgetIds.push(noteId);
  scan.purged += 1;
}

function scanMissingFile(scan: DeckScan, note: AnkiNoteInfo): void {
  const record = scan.context.ledger[note.noteId];
  if (decideMissingFile(note, record) === "RESURRECT") {
    scan.eligible.push(note);
    scan.decisions[note.noteId] = true;
    return;
  }
  forgetMissingRecord(scan, note.noteId);
}

async function enrollIfLinked(
  scan: DeckScan,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<boolean> {
  if (scan.context.ledger[note.noteId] !== undefined) {
    return true;
  }
  const { contentReader, vault, yaml } = scan.context;
  const block = await findVaultNoteBlock(
    vault,
    index,
    note.noteId,
    yaml,
    contentReader,
  );
  if (block === null) {
    return false;
  }
  const record = await enrollmentFor(scan.context, note, block);
  scan.context.ledger[note.noteId] = record;
  scan.enrollments.push({ noteId: note.noteId, record });
  return true;
}

async function scanPresentNote(
  scan: DeckScan,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<void> {
  const { contentReader, vault, yaml } = scan.context;
  const pack = await scan.context.packFor(note.modelName ?? "Unknown");
  if (pack === undefined) {
    scan.counts.skippedUnmapped += 1;
    return;
  }
  scan.fieldMappings[pack.modelName] = pack.mapping;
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

async function scanDeckNote(
  scan: DeckScan,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<void> {
  if (isNoteSkipped(scan.context, note.noteId)) {
    return;
  }
  if (!(await enrollIfLinked(scan, note, index))) {
    return;
  }
  await scanPresentNote(scan, note, index);
}

async function scanDeck(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  notes: readonly AnkiNoteInfo[],
): Promise<DeckScan> {
  const scan = createDeckScan(scope, snapshot);
  for (const note of notes) {
    await scanDeckNote(scan, note, scope.scan.tracked);
  }
  return scan;
}

function finishScan(scan: DeckScan): void {
  scan.counts.pushed = scan.context.pushes.length;
  scan.counts.refreshed = scan.eligible.length;
}

function importRequestFor(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  scan: DeckScan,
): ExecuteImportRequest | null {
  if (scan.eligible.length === 0) {
    return null;
  }
  return buildImportExecutionRequest({
    ankiWinsNoteIds: scan.eligible.map((note) => note.noteId),
    decisions: scan.decisions,
    deckName: snapshot.deckName,
    fieldMappings: scan.fieldMappings,
    noteLifecycle: scan.context.ledger,
    notes: scan.eligible,
    targetFolder: "",
    vaultScan: scope.scan,
  });
}

function deckPlanFor(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  scan: DeckScan,
  notes: readonly AnkiNoteInfo[],
): DeckPlan {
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
  const scan = await scanDeck(scope, snapshot, notes);
  finishScan(scan);
  return deckPlanFor(scope, snapshot, scan, notes);
}

export async function planNote(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
  note: AnkiNoteInfo,
): Promise<DeckPlan> {
  const scan = createDeckScan(scope, snapshot);
  await scanDeckNote(scan, note, scope.scan.tracked);
  finishScan(scan);
  return deckPlanFor(scope, snapshot, scan, [note]);
}

function recordSnapshot(
  settings: ISettings,
  snapshot: PlannedDeck["snapshot"],
): void {
  settings.deckImportSnapshots[snapshot.deckName] = {
    ...snapshot,
    importedAt: Date.now(),
  };
}

function baselinesFor(pushes: readonly PushedNote[]): SyncedBaseline[] {
  return pushes.map((pushed) => ({
    hash: pushed.hash,
    noteId: pushed.source.noteId,
  }));
}

async function applyPushes(
  scope: SyncApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  recordSnapshot(scope.settings, planned.snapshot);
  await pushNotesToAnki(scope.anki, planned.pushes);
  await recordSyncedBaselines(
    scope.anki,
    scope.settings,
    baselinesFor(planned.pushes),
  );
}

async function applyImport(
  scope: SyncApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  if (planned.importRequest === null) {
    return;
  }
  const report = await executeImport(
    scope.anki,
    scope.vault,
    planned.importRequest,
    scope.yaml,
  );
  recordImportedHashes(
    scope.settings.noteLifecycle,
    report.syncedNotes,
    report.syncedHashes,
    Date.now(),
  );
  recordSnapshot(scope.settings, planned.snapshot);
}

export async function applyDeck(
  scope: SyncApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  await applyPushes(scope, planned);
  await applyImport(scope, planned);
}
