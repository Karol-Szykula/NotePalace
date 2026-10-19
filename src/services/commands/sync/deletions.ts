import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import {
  classifyNoteLifecycle,
  transitionNoteLifecycle,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle";
import { syncActFor } from "src/services/commands/sync/decisions";
import type { YamlEngine } from "src/services/yaml-engine";
import type { SyncScope } from "src/services/commands/sync/scope";
import {
  fileHasNoteFence,
  removeNoteFromFile,
} from "src/services/commands/sync/note-fence";

const notesInfoChunkSize = 50;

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

async function liveNoteIds(
  anki: Anki,
  liveIds: Set<number>,
  records: ISettings["noteLifecycle"],
): Promise<Set<number>> {
  const candidates = pendingNoteIds(liveIds, records);
  if (candidates.length === 0) {
    return liveIds;
  }
  const stillLive = new Set(liveIds);
  for (let index = 0; index < candidates.length; index += notesInfoChunkSize) {
    const chunk = await anki.getNotes(
      candidates.slice(index, index + notesInfoChunkSize),
    );
    for (const note of chunk) {
      stillLive.add(note.noteId);
    }
  }
  return stillLive;
}

async function planVaultRemoval(
  scope: SyncScope,
  record: NoteLifecycleRecord,
  noteId: number,
): Promise<string | null> {
  const { index, vault, yaml } = scope;
  const path = index.get(noteId);
  if (path === undefined) {
    return null;
  }
  const status = classifyNoteLifecycle({
    anki: undefined,
    block: { id: noteId },
    record,
  });
  const act = syncActFor(status);
  transitionNoteLifecycle(status, act);
  return (await fileHasNoteFence(vault, path, noteId, yaml)) ? path : null;
}

function isUnforgottenMissingRecord(
  record: NoteLifecycleRecord | undefined,
  noteId: number,
  existingIds: ReadonlySet<number>,
  skipped: ReadonlySet<number>,
): record is NoteLifecycleRecord {
  return (
    record !== undefined && !existingIds.has(noteId) && !skipped.has(noteId)
  );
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
    if (
      !isUnforgottenMissingRecord(record, noteId, existingIds, alreadyForgotten)
    ) {
      continue;
    }
    deletions.push({
      noteId,
      path: await planVaultRemoval(scope, record, noteId),
    });
  }
  return { deletions, purgedRecords: deletions.length };
}

export interface DeletionApplyScope {
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

async function removePlannedFiles(
  scope: DeletionApplyScope,
  deletions: readonly PlannedDeletion[],
): Promise<number> {
  let deleted = 0;
  for (const deletion of deletions) {
    if (deletion.path === null) {
      continue;
    }
    const removed = await removeNoteFromFile(
      scope.vault,
      deletion.path,
      deletion.noteId,
      scope.yaml,
    );
    if (removed) {
      deleted += 1;
    }
  }
  return deleted;
}

function forgetPlannedRecords(
  settings: ISettings,
  deletions: readonly PlannedDeletion[],
  forgotten: readonly number[],
): void {
  forgetRecords(settings, [
    ...deletions.map((item) => item.noteId),
    ...forgotten,
  ]);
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
