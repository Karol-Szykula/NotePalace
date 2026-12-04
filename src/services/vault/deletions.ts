import { TFile } from "obsidian";
import type { EventRef, TAbstractFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { deckFolder } from "src/services/vault/paths";
import {
  extractYamlNoteIds,
  isOutsideRoot,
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

interface NoteIdTracker {
  forgetPath(path: string): number[];
  movePath(oldPath: string, newPath: string): boolean;
  setAll(entries: ReadonlyMap<string, Set<number>>): void;
  setPath(path: string, ids: ReadonlySet<number>): number[];
}

function createNoteIdTracker(): NoteIdTracker {
  const idsByPath = new Map<string, Set<number>>();
  const pathsById = new Map<number, Set<string>>();

  function removePath(noteId: number, path: string): void {
    const paths = pathsById.get(noteId);
    if (paths === undefined) {
      return;
    }
    paths.delete(path);
    if (paths.size === 0) {
      pathsById.delete(noteId);
    }
  }

  function addPath(noteId: number, path: string): void {
    const paths = pathsById.get(noteId) ?? new Set<string>();
    paths.add(path);
    pathsById.set(noteId, paths);
  }

  function setPath(path: string, ids: ReadonlySet<number>): number[] {
    const previous = idsByPath.get(path) ?? new Set<number>();
    for (const noteId of previous) {
      removePath(noteId, path);
    }
    idsByPath.set(path, new Set(ids));
    for (const noteId of ids) {
      addPath(noteId, path);
    }
    return [...previous].filter((noteId) => !pathsById.has(noteId));
  }

  function forgetPath(path: string): number[] {
    const previous = idsByPath.get(path);
    idsByPath.delete(path);
    if (previous === undefined) {
      return [];
    }
    for (const noteId of previous) {
      removePath(noteId, path);
    }
    return [...previous].filter((noteId) => !pathsById.has(noteId));
  }

  function movePath(oldPath: string, newPath: string): boolean {
    const ids = idsByPath.get(oldPath);
    if (ids === undefined) {
      return false;
    }
    forgetPath(oldPath);
    setPath(newPath, ids);
    return true;
  }

  function setAll(entries: ReadonlyMap<string, Set<number>>): void {
    idsByPath.clear();
    pathsById.clear();
    for (const [path, ids] of entries) {
      setPath(path, ids);
    }
  }

  return { forgetPath, movePath, setAll, setPath };
}

interface ReadToken {
  path: string;
  revision: number;
}

interface PathRevisions {
  begin(path: string): ReadToken;
  invalidate(path: string): void;
  isCurrent(token: ReadToken): boolean;
}

function createPathRevisions(): PathRevisions {
  const revisions = new Map<string, number>();

  function invalidate(path: string): void {
    revisions.set(path, (revisions.get(path) ?? 0) + 1);
  }

  return {
    begin(path) {
      invalidate(path);
      return { path, revision: revisions.get(path) ?? 0 };
    },
    invalidate,
    isCurrent(token) {
      return (revisions.get(token.path) ?? 0) === token.revision;
    },
  };
}

function trackAfterRead(
  vault: Vault,
  file: TFile,
  revisions: PathRevisions,
  apply: (path: string, ids: Set<number>) => void,
): void {
  const path = file.path;
  const token = revisions.begin(path);
  void readNoteIds(vault, file).then((ids) => {
    if (revisions.isCurrent(token)) {
      apply(path, ids);
    }
  });
}

async function primeTracker(
  vault: Vault,
  settings: ISettings,
  tracker: NoteIdTracker,
): Promise<void> {
  const entries = new Map<string, Set<number>>();
  const files = noteFilesInVault(vault, deckFolder(settings.deckName)).tracked;
  for (const file of files) {
    entries.set(file.path, await readNoteIds(vault, file));
  }
  tracker.setAll(entries);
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
  const tracker = createNoteIdTracker();
  const revisions = createPathRevisions();

  function remember(file: TFile): void {
    trackAfterRead(vault, file, revisions, (path, ids) =>
      tracker.setPath(path, ids),
    );
  }

  function isFileOutsideRoot(file: TAbstractFile): boolean {
    return isOutsideRoot(file.path, deckFolder(settings.deckName));
  }

  function onCreated(file: TAbstractFile): void {
    if (isMarkdownFile(file) && !isFileOutsideRoot(file)) {
      remember(file);
    }
  }

  function onModified(file: TAbstractFile): void {
    if (!isMarkdownFile(file)) {
      return;
    }
    if (isFileOutsideRoot(file)) {
      revisions.invalidate(file.path);
      tracker.forgetPath(file.path);
      return;
    }
    trackAfterRead(vault, file, revisions, (path, ids) =>
      markDeleted(settings, save, tracker.setPath(path, ids)),
    );
  }

  function onDeleted(file: TAbstractFile): void {
    revisions.invalidate(file.path);
    const removed = tracker.forgetPath(file.path);
    if (!isFileOutsideRoot(file)) {
      markDeleted(settings, save, removed);
    }
  }

  function onRenamed(file: TAbstractFile, oldPath: string): void {
    revisions.invalidate(oldPath);
    revisions.invalidate(file.path);
    if (!isMarkdownFile(file) || isFileOutsideRoot(file)) {
      tracker.forgetPath(oldPath);
      return;
    }
    if (!tracker.movePath(oldPath, file.path)) {
      remember(file);
    }
  }

  function prime(): Promise<void> {
    return primeTracker(vault, settings, tracker);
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
