import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import {
  classifyNoteLifecycle,
  transitionNoteLifecycle,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle";
import { decisionActFor, isInScope } from "src/services/notes/decision-table";
import type { VaultNoteIndex } from "src/services/vault/vault";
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
  record: NoteLifecycleRecord,
  noteId: number,
  index: VaultNoteIndex,
  vault: Vault,
  yaml: YamlEngine,
): Promise<string | null> {
  const path = index.get(noteId);
  if (path === undefined) {
    return null;
  }
  const status = classifyNoteLifecycle({
    anki: undefined,
    block: { id: noteId },
    record,
  });
  const act = decisionActFor("sync", status);
  if (!isInScope(act)) {
    throw new Error(`Sync cannot handle ${status}`);
  }
  transitionNoteLifecycle(status, act);
  return (await fileHasNoteFence(vault, path, noteId, yaml)) ? path : null;
}

function isDeletionCandidate(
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
  const { anki, index, settings, vault, yaml } = scope;
  const records = settings.noteLifecycle;
  const existingIds = await liveNoteIds(anki, liveIds, records);
  const deletions: PlannedDeletion[] = [];
  for (const [key, record] of Object.entries(records)) {
    const noteId = Number(key);
    if (!isDeletionCandidate(record, noteId, existingIds, alreadyForgotten)) {
      continue;
    }
    deletions.push({
      noteId,
      path: await planVaultRemoval(record, noteId, index, vault, yaml),
    });
  }
  return { deletions, purgedRecords: deletions.length };
}

async function removePlannedFiles(
  vault: Vault,
  yaml: YamlEngine,
  deletions: readonly PlannedDeletion[],
): Promise<void> {
  for (const deletion of deletions) {
    if (deletion.path !== null) {
      await removeNoteFromFile(vault, deletion.path, deletion.noteId, yaml);
    }
  }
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
  vault: Vault,
  yaml: YamlEngine,
  deletions: readonly PlannedDeletion[],
  forgotten: readonly number[],
  settings: ISettings,
): Promise<void> {
  await removePlannedFiles(vault, yaml, deletions);
  forgetPlannedRecords(settings, deletions, forgotten);
}
