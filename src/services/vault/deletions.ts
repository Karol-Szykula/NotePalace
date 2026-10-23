import { TFile } from "obsidian";
import type { EventRef, TAbstractFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import {
  extractYamlNoteIds,
  isIgnoredPath,
  noteFilesInVault,
} from "src/services/vault/vault";

export interface DeletionWatch {
  dispose(): void;
  prime(): Promise<void>;
}

function isMarkdownFile(file: TAbstractFile): file is TFile {
  return file instanceof TFile && file.extension === "md";
}

async function readNoteIds(vault: Vault, file: TFile): Promise<Set<number>> {
  try {
    return new Set(extractYamlNoteIds(await vault.cachedRead(file)));
  } catch {
    return new Set<number>();
  }
}

function idsRemoved(previous: Set<number>, current: Set<number>): number[] {
  return [...previous].filter((id) => !current.has(id));
}

function markRecordsDeleted(
  settings: ISettings,
  noteIds: readonly number[],
): boolean {
  const at = Date.now();
  let changed = false;
  for (const noteId of noteIds) {
    const record = settings.noteLifecycle[noteId];
    if (record === undefined || record.deletedAt !== undefined) {
      continue;
    }
    record.deletedAt = at;
    changed = true;
  }
  return changed;
}

function markDeleted(
  settings: ISettings,
  save: () => void,
  noteIds: readonly number[],
): void {
  if (markRecordsDeleted(settings, noteIds)) {
    save();
  }
}

async function primeNoteIds(
  vault: Vault,
  ignoredDirectories: string,
  idsByPath: Map<string, Set<number>>,
): Promise<void> {
  idsByPath.clear();
  const files = noteFilesInVault(vault, ignoredDirectories).tracked;
  for (const file of files) {
    idsByPath.set(file.path, await readNoteIds(vault, file));
  }
}

function releaseWatchers(vault: Vault, refs: EventRef[]): void {
  for (const ref of refs) {
    vault.offref(ref);
  }
  refs.length = 0;
}

/**
 * Remembers when a tracked note's block leaves the vault (its file deleted or
 * the block removed from a living file) by stamping `deletedAt` on the record.
 * Sync reads that timestamp to decide between resurrecting and forgetting.
 */
function createDeletionHandlers(
  vault: Vault,
  settings: ISettings,
  save: () => void,
) {
  const idsByPath = new Map<string, Set<number>>();

  function remember(file: TFile): void {
    void readNoteIds(vault, file).then((ids) => idsByPath.set(file.path, ids));
  }

  function isIgnored(file: TAbstractFile): boolean {
    return isIgnoredPath(file.path, settings.ignoredDirectories);
  }

  function onCreated(file: TAbstractFile): void {
    if (isMarkdownFile(file) && !isIgnored(file)) {
      remember(file);
    }
  }

  function onModified(file: TAbstractFile): void {
    if (!isMarkdownFile(file)) {
      return;
    }
    if (isIgnored(file)) {
      idsByPath.delete(file.path);
      return;
    }
    void readNoteIds(vault, file).then((ids) => {
      const previous = idsByPath.get(file.path) ?? new Set<number>();
      idsByPath.set(file.path, ids);
      markDeleted(settings, save, idsRemoved(previous, ids));
    });
  }

  function onDeleted(file: TAbstractFile): void {
    const removed = idsByPath.get(file.path);
    idsByPath.delete(file.path);
    if (isIgnored(file)) {
      return;
    }
    if (removed !== undefined) {
      markDeleted(settings, save, [...removed]);
    }
  }

  function onRenamed(file: TAbstractFile, oldPath: string): void {
    const ids = idsByPath.get(oldPath);
    idsByPath.delete(oldPath);
    if (!isMarkdownFile(file) || isIgnored(file)) {
      return;
    }
    if (ids === undefined) {
      remember(file);
      return;
    }
    idsByPath.set(file.path, ids);
  }

  async function prime(): Promise<void> {
    await primeNoteIds(vault, settings.ignoredDirectories, idsByPath);
  }

  return { onCreated, onDeleted, onModified, onRenamed, prime };
}

export function watchNoteDeletions(
  vault: Vault,
  settings: ISettings,
  save: () => void,
): DeletionWatch {
  const handlers = createDeletionHandlers(vault, settings, save);
  const refs: EventRef[] = [
    vault.on("create", handlers.onCreated),
    vault.on("modify", handlers.onModified),
    vault.on("delete", handlers.onDeleted),
    vault.on("rename", handlers.onRenamed),
  ];

  return {
    prime: handlers.prime,
    dispose(): void {
      releaseWatchers(vault, refs);
    },
  };
}
