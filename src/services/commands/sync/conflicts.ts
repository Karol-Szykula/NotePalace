import { TFile } from "obsidian";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import { buildPushedNote, type PushedNote } from "src/services/commands/push";
import { applyPushedNote } from "src/services/commands/sync/decks";
import type { PlannedConflict } from "src/services/commands/sync/scan";
import type { SyncApplyScope } from "src/services/commands/sync/scope";
import { buildYamlNoteFields } from "src/services/notes/fields";
import { computeContentHash } from "src/services/notes/content-hash";
import {
  combineMediaDigests,
  noteMediaNames,
  type MediaDigest,
} from "src/services/notes/media-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { packForModel, type NotePack } from "src/services/notes/packs";
import {
  deckAttachmentsFolder,
  importDeckMedia,
  mediaFilesByName,
  mediaNameAllocator,
  rewriteMarkdownMediaReferences,
  vaultMediaDigests,
} from "src/services/vault/media";
import { replaceNoteInFile } from "./note-fence";

async function importedMediaHash(
  scope: SyncApplyScope,
  conflict: PlannedConflict,
  names: readonly string[],
): Promise<string> {
  const digests: MediaDigest[] | null = await vaultMediaDigests(
    {
      byName: mediaFilesByName(scope.vault),
      folder: deckAttachmentsFolder(
        conflict.deckName,
        scope.settings.rootFolder,
      ),
      names,
      vault: scope.vault,
    },
    new Map(),
  );
  return digests === null ? "" : await combineMediaDigests(digests);
}

async function applyPull(
  scope: SyncApplyScope,
  conflict: PlannedConflict,
  pack: NotePack,
): Promise<void> {
  const fields = buildYamlNoteFields(conflict.note, pack.mapping);
  const names = noteMediaNames(conflict.note);
  const media = await importDeckMedia(
    scope.anki,
    scope.vault,
    conflict.deckName,
    names,
    scope.settings.rootFolder,
  );
  const front = rewriteMarkdownMediaReferences(fields.front, media.written);
  const back = rewriteMarkdownMediaReferences(fields.back, media.written);
  const block = {
    ...conflict.block,
    back,
    front,
    tags: fields.tags,
  };
  if (
    !(await replaceNoteInFile(scope.vault, conflict.file, block, scope.yaml))
  ) {
    throw new Error(`the conflict file ${conflict.file} has no note block`);
  }
  scope.settings.noteLifecycle[conflict.note.noteId] = syncedCleanRecord({
    deck: conflict.deckName,
    hash: await computeContentHash(front, back, fields.tags, block.model),
    mediaHash: await importedMediaHash(scope, conflict, names),
    mod: conflict.note.mod ?? 0,
  });
}

async function applyPush(
  scope: SyncApplyScope,
  conflict: PlannedConflict,
  pack: NotePack,
  allocator: ReturnType<typeof mediaNameAllocator>,
): Promise<PushedNote> {
  const file = scope.vault.getAbstractFileByPath(conflict.file);
  if (!(file instanceof TFile)) {
    throw new Error(`the conflict file ${conflict.file} is gone`);
  }
  return await buildPushedNote(
    scope.vault,
    {
      block: conflict.block,
      deckName: conflict.deckName,
      file,
    },
    pack,
    conflict.note,
    allocator,
  );
}

export interface AppliedConflict {
  readonly conflict: PlannedConflict;
  readonly kind: "pull" | "push";
  readonly pushed?: PushedNote | undefined;
}

export async function applyConflictDecisions(
  scope: SyncApplyScope,
  conflicts: readonly PlannedConflict[],
  decisions: ConflictDecisions,
  signal?: AbortSignal,
): Promise<readonly AppliedConflict[]> {
  const applied: AppliedConflict[] = [];
  const allocator = mediaNameAllocator();
  for (const conflict of conflicts) {
    if (signal?.aborted === true) {
      break;
    }
    const choice = decisions[conflict.note.noteId];
    if (choice === undefined || choice === "skip") {
      continue;
    }
    const modelName = conflict.note.modelName ?? conflict.block.model;
    const pack = await packForModel(scope.vault, modelName);
    if (pack === undefined) {
      throw new Error(`the conflict model ${modelName} has no pack`);
    }
    if (choice === "push") {
      const pushed = await applyPush(scope, conflict, pack, allocator);
      await applyPushedNote(scope, pushed);
      applied.push({ conflict, kind: "push", pushed });
    } else {
      await applyPull(scope, conflict, pack);
      applied.push({ conflict, kind: "pull" });
    }
  }
  return applied;
}
