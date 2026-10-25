import type { Vault } from "obsidian";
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
import type { YamlEngine } from "src/services/yaml-engine";
import {
  isNoteSkipped,
  type SyncScope,
} from "src/services/commands/sync/scope";
import {
  fileHasNoteFence,
  removeNoteFromFile,
} from "src/services/commands/sync/note-fence";
import { soleVaultPath } from "src/services/vault/vault";

export interface PlannedDeletion {
  noteId: number;
  path: string | null;
}

export interface PlannedDeletions {
  deletions: PlannedDeletion[];
  purgedRecords: number;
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

function isNotForgotten(noteId: number, skipped: ReadonlySet<number>): boolean {
  return !skipped.has(noteId);
}

function isUnforgottenMissingRecord(
  record: NoteLifecycleRecord | undefined,
  noteId: number,
  existingIds: ReadonlySet<number>,
  skipped: ReadonlySet<number>,
): record is NoteLifecycleRecord {
  return (
    record !== undefined &&
    isMissingFromAnki(noteId, existingIds) &&
    isNotForgotten(noteId, skipped)
  );
}

async function planDeletion(
  scope: SyncScope,
  record: NoteLifecycleRecord,
  noteId: number,
): Promise<PlannedDeletion> {
  return { noteId, path: await planVaultRemoval(scope, record, noteId) };
}

export async function planNoteDeletion(
  scope: SyncScope,
  noteId: number,
): Promise<PlannedDeletion | null> {
  const record = scope.settings.noteLifecycle[noteId];
  if (record === undefined || isNoteSkipped(scope, noteId)) {
    return null;
  }
  return await planDeletion(scope, record, noteId);
}

export async function planAnkiDeletions(
  scope: SyncScope,
  liveIds: Set<number>,
  alreadyForgotten: ReadonlySet<number>,
): Promise<PlannedDeletions> {
  const { anki, settings } = scope;
  const records = settings.noteLifecycle;
  const existingIds = await liveNoteIds(anki, liveIds, records);
  const deletions: PlannedDeletion[] = [];
  for (const [key, record] of Object.entries(records)) {
    const noteId = Number(key);
    if (isNoteSkipped(scope, noteId)) {
      continue;
    }
    if (
      !isUnforgottenMissingRecord(record, noteId, existingIds, alreadyForgotten)
    ) {
      continue;
    }
    deletions.push(await planDeletion(scope, record, noteId));
  }
  return { deletions, purgedRecords: deletions.length };
}

export interface DeletionApplyScope {
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

async function removePlannedFile(
  scope: DeletionApplyScope,
  deletion: PlannedDeletion,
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

async function removePlannedFiles(
  scope: DeletionApplyScope,
  deletions: readonly PlannedDeletion[],
): Promise<number> {
  let deleted = 0;
  for (const deletion of deletions) {
    if (await removePlannedFile(scope, deletion)) {
      deleted += 1;
    }
  }
  return deleted;
}

function plannedNoteIds(deletions: readonly PlannedDeletion[]): number[] {
  return deletions.map((item) => item.noteId);
}

function forgetPlannedRecords(
  settings: ISettings,
  deletions: readonly PlannedDeletion[],
  forgotten: readonly number[],
): void {
  forgetRecords(settings, [...plannedNoteIds(deletions), ...forgotten]);
}

export async function applyAnkiDeletions(
  scope: DeletionApplyScope,
  deletions: readonly PlannedDeletion[],
  forgotten: readonly number[],
): Promise<number> {
  const deleted = await removePlannedFiles(scope, deletions);
  forgetPlannedRecords(scope.settings, deletions, forgotten);
  return deleted;
}
