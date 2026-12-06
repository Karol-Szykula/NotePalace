import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import { fetchNotesByIds } from "src/services/anki/read";
import {
  classifyNoteLifecycle,
  transitionNoteLifecycle,
  type NoteLifecycleRecord,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import { syncActFor } from "src/services/notes/decision-table";
import {
  isNoteSkipped,
  type SyncApplyScope,
  type SyncScope,
} from "src/services/commands/sync/scope";
import { isDeckNameInScope } from "src/services/commands/sync/deck-scope";
import {
  fileHasNoteFence,
  removeNoteFromFile,
} from "src/services/commands/sync/note-fence";
import { soleVaultPath } from "src/services/vault/vault";

export interface PlannedVaultDeletion {
  noteId: number;
  path: string | null;
}

export interface PlannedNoteDeletion {
  front: string;
  noteId: number;
}

function forgetRecords(settings: ISettings, noteIds: readonly number[]): void {
  settings.noteLifecycle = Object.fromEntries(
    Object.entries(settings.noteLifecycle).filter(
      ([id]) => !noteIds.includes(Number(id)),
    ),
  );
}

function pendingNoteIds(
  liveIds: ReadonlySet<number>,
  records: ISettings["noteLifecycle"],
): number[] {
  return Object.keys(records)
    .map(Number)
    .filter((noteId) => !liveIds.has(noteId));
}

async function notesLiveInAnki(
  anki: Anki,
  noteIds: readonly number[],
): Promise<number[]> {
  const notes = await fetchNotesByIds(anki, [...noteIds]);
  return notes.map((note) => note.noteId);
}

async function liveNoteIds(
  anki: Anki,
  liveIds: ReadonlySet<number>,
  records: ISettings["noteLifecycle"],
): Promise<Set<number>> {
  const candidates = pendingNoteIds(liveIds, records);
  if (candidates.length === 0) {
    return new Set(liveIds);
  }
  const stillLive = new Set(liveIds);
  for (const noteId of await notesLiveInAnki(anki, candidates)) {
    stillLive.add(noteId);
  }
  return stillLive;
}

function syncStatusFor(
  noteId: number,
  record: NoteLifecycleRecord,
): NoteLifecycleStatus {
  return classifyNoteLifecycle({
    anki: undefined,
    block: { id: noteId },
    record,
  });
}

function requireSyncTransition(status: NoteLifecycleStatus): void {
  transitionNoteLifecycle(status, syncActFor(status));
}

async function pathWithFence(
  scope: SyncScope,
  path: string,
  noteId: number,
): Promise<string | null> {
  const hasFence = await fileHasNoteFence(
    scope.vault,
    path,
    noteId,
    scope.yaml,
  );
  return hasFence ? path : null;
}

async function planVaultRemoval(
  scope: SyncScope,
  record: NoteLifecycleRecord,
  noteId: number,
): Promise<string | null> {
  const path = soleVaultPath(scope.scan.tracked, noteId);
  if (path === undefined) {
    return null;
  }
  requireSyncTransition(syncStatusFor(noteId, record));
  return pathWithFence(scope, path, noteId);
}

function isMissingFromAnki(
  noteId: number,
  existingIds: ReadonlySet<number>,
): boolean {
  return !existingIds.has(noteId);
}

function isMissingRecord(
  record: NoteLifecycleRecord | undefined,
  noteId: number,
  existingIds: ReadonlySet<number>,
): record is NoteLifecycleRecord {
  return record !== undefined && isMissingFromAnki(noteId, existingIds);
}

async function planVaultDeletion(
  scope: SyncScope,
  record: NoteLifecycleRecord,
  noteId: number,
): Promise<PlannedVaultDeletion> {
  return { noteId, path: await planVaultRemoval(scope, record, noteId) };
}

export async function planVaultDeletions(
  scope: SyncScope,
  liveIds: Set<number>,
): Promise<PlannedVaultDeletion[]> {
  const { anki, settings } = scope;
  const records = settings.noteLifecycle;
  const existingIds = await liveNoteIds(anki, liveIds, records);
  const vaultDeletions: PlannedVaultDeletion[] = [];
  for (const [key, record] of Object.entries(records)) {
    const noteId = Number(key);
    if (isNoteSkipped(scope, noteId)) {
      continue;
    }
    if (!isMissingRecord(record, noteId, existingIds)) {
      continue;
    }
    if (
      scope.deckScope !== null &&
      !isDeckNameInScope(record.lastDeck, scope.deckScope.name)
    ) {
      continue;
    }
    vaultDeletions.push(await planVaultDeletion(scope, record, noteId));
  }
  return vaultDeletions;
}

async function removePlannedFile(
  scope: SyncApplyScope,
  deletion: PlannedVaultDeletion,
): Promise<boolean> {
  if (deletion.path === null) {
    return false;
  }
  return removeNoteFromFile(
    scope.vault,
    deletion.path,
    deletion.noteId,
    scope.yaml,
  );
}

export interface AppliedDeletions {
  readonly deleted: number;
  readonly noteDeletions: readonly PlannedNoteDeletion[];
  readonly vaultDeletions: readonly PlannedVaultDeletion[];
}

export async function applyDeletions(
  scope: SyncApplyScope,
  vaultDeletions: readonly PlannedVaultDeletion[],
  noteDeletions: readonly PlannedNoteDeletion[],
  signal?: AbortSignal,
): Promise<AppliedDeletions> {
  const appliedVaultDeletions: PlannedVaultDeletion[] = [];
  const appliedNoteDeletions: PlannedNoteDeletion[] = [];
  let deleted = 0;
  for (const deletion of vaultDeletions) {
    if (signal?.aborted === true) {
      break;
    }
    if (await removePlannedFile(scope, deletion)) {
      deleted += 1;
    }
    forgetRecords(scope.settings, [deletion.noteId]);
    appliedVaultDeletions.push(deletion);
  }
  for (const noteDeletion of noteDeletions) {
    if (signal?.aborted === true) {
      break;
    }
    await scope.anki.deleteNotes([noteDeletion.noteId]);
    forgetRecords(scope.settings, [noteDeletion.noteId]);
    appliedNoteDeletions.push(noteDeletion);
    deleted += 1;
  }
  return {
    deleted,
    noteDeletions: appliedNoteDeletions,
    vaultDeletions: appliedVaultDeletions,
  };
}
