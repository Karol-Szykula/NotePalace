import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { DeckImportSnapshot } from "src/conf/settings";
import type { ExecuteImportRequest } from "src/services/commands/import/contract";
import { fetchDeckNotes } from "src/services/anki/read";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";
import { packForModel } from "src/services/notes/packs";
import type { PushedNote } from "src/services/commands/push";
import {
  findVaultNoteBlock,
  noteFileAt,
  type VaultNoteIndex,
} from "src/services/vault/vault";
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
  forgetIds: number[];
  purged: number;
}

function createContext(scope: SyncScope): SyncContext {
  return {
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
  };
}

function createDeckScan(
  scope: SyncScope,
  snapshot: DeckImportSnapshot,
): DeckScan {
  return {
    context: createContext(scope),
    counts: emptyDeckReport(snapshot.deckName),
    decisions: {},
    eligible: [],
    enrollments: [],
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

async function linkedBlock(
  scan: DeckScan,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
) {
  const { contentReader, vault, yaml } = scan.context;
  return findVaultNoteBlock(vault, index, note.noteId, yaml, contentReader);
}

async function enrollIfLinked(
  scan: DeckScan,
  snapshot: DeckImportSnapshot,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<boolean> {
  if (scan.context.ledger[note.noteId] !== undefined) {
    return true;
  }
  const block = await linkedBlock(scan, note, index);
  if (block === null) {
    return false;
  }
  const record = await enrollmentFor(snapshot, note, block);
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

async function scanDeckNote(
  scan: DeckScan,
  snapshot: DeckImportSnapshot,
  note: AnkiNoteInfo,
  index: VaultNoteIndex,
): Promise<void> {
  if (!(await enrollIfLinked(scan, snapshot, note, index))) {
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
    await scanDeckNote(scan, snapshot, note, scope.index);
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
  await scanDeckNote(scan, snapshot, note, scope.index);
  finishScan(scan);
  return deckPlanFor(scope, snapshot, scan, [note]);
}
