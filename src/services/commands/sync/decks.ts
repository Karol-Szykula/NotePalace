import type { AnkiNoteInfo } from "src/entities/anki-note";
import {
  pushNotesToAnki,
  recordSyncedBaselines,
  type PushedNote,
  type PushedBaseline,
} from "src/services/commands/push";
import {
  emptyDeckReport,
  type SyncDeckReport,
} from "src/services/commands/sync/report";
import {
  blockedModelsFor,
  collectStep,
  decideMissingFile,
  enrollmentFor,
  recordBlockedNote,
  stepForPresentNote,
  type PlannedBlockedModel,
  type PlannedBlockedNote,
  type PlannedEnrollment,
  type SyncContext,
  type SyncScope,
} from "src/services/commands/sync/scan";
import {
  isNoteSkipped,
  type SyncApplyScope,
} from "src/services/commands/sync/scope";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";
import {
  deckForPath,
  findVaultNoteBlock,
  noteFileAt,
  type VaultNoteIndex,
} from "src/services/vault/vault";

export interface PlannedDeck {
  deckName: string;
  pushes: PushedNote[];
  report: SyncDeckReport;
}

export interface DeckPlan {
  blockedModels: PlannedBlockedModel[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  planned: PlannedDeck;
  purged: number;
  untrackedMedia: number[];
}

interface DeckScan {
  blocked: Map<string, PlannedBlockedNote[]>;
  context: SyncContext;
  counts: SyncDeckReport;
  enrollments: PlannedEnrollment[];
  forgetIds: number[];
  purged: number;
}

function createDeckScan(scope: SyncScope, deckName: string): DeckScan {
  return {
    blocked: new Map(),
    context: {
      ...scope,
      ledger: { ...scope.settings.noteLifecycle },
      pushes: [],
      untrackedMedia: [],
    },
    counts: emptyDeckReport(deckName),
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
    scan.counts.awaitingImport += 1;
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
  const file = noteFileAt(vault, index, note.noteId);
  const blockDeck =
    file === null
      ? (note.deckName ?? "")
      : deckForPath(file.path, scan.context.settings.rootFolder);
  const record = await enrollmentFor(scan.context, note, block, blockDeck);
  scan.context.ledger[note.noteId] = record;
  scan.enrollments.push({
    front: block.front,
    noteId: note.noteId,
    path: file?.path ?? null,
    record,
  });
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
    recordBlockedNote(scan.blocked, note);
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
  collectStep(scan.counts, step);
}

async function scanTrackedNote(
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

function finishScan(scan: DeckScan): void {
  scan.counts.pushed = scan.context.pushes.length;
}

function deckPlanFor(scan: DeckScan): DeckPlan {
  return {
    blockedModels: blockedModelsFor(scan.blocked),
    enrollments: scan.enrollments,
    forgets: scan.forgetIds,
    planned: {
      deckName: scan.counts.deckName,
      pushes: scan.context.pushes,
      report: scan.counts,
    },
    purged: scan.purged,
    untrackedMedia: scan.context.untrackedMedia,
  };
}

export interface PlanDeckParams {
  readonly deckName: string;
  readonly notesById: ReadonlyMap<number, AnkiNoteInfo>;
  readonly resurrected: readonly AnkiNoteInfo[];
  readonly scope: SyncScope;
  readonly trackedIds: readonly number[];
}

function addResurrected(
  scan: DeckScan,
  resurrected: readonly AnkiNoteInfo[],
): void {
  scan.counts.awaitingImport += resurrected.length;
}

export async function planDeck(params: PlanDeckParams): Promise<DeckPlan> {
  const scan = createDeckScan(params.scope, params.deckName);
  for (const noteId of params.trackedIds) {
    const note = params.notesById.get(noteId);
    if (note !== undefined) {
      await scanTrackedNote(scan, note, params.scope.scan.tracked);
    }
  }
  addResurrected(scan, params.resurrected);
  finishScan(scan);
  return deckPlanFor(scan);
}

function baselinesFor(pushes: readonly PushedNote[]): PushedBaseline[] {
  return pushes.map((pushed) => ({
    deck: pushed.note.deckName,
    hash: pushed.hash,
    mediaHash: pushed.mediaHash,
    noteId: pushed.source.noteId,
  }));
}

async function applyPushes(
  scope: SyncApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  await pushNotesToAnki(scope.anki, planned.pushes);
  await recordSyncedBaselines(
    scope.anki,
    scope.settings,
    baselinesFor(planned.pushes),
  );
}

export async function applyDeck(
  scope: SyncApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  await applyPushes(scope, planned);
}
