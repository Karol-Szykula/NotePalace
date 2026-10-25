import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import { readYamlNotes } from "src/services/notes/document";
import {
  countNoteFormBlocks,
  createNoteFencePattern,
} from "src/services/notes/document";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import type { YamlNote } from "src/services/notes/document";

export interface VaultNoteEntry {
  occurrences: number;
  paths: string[];
}

export interface DuplicateNoteId {
  noteId: number;
  occurrences: number;
  paths: string[];
}

export type VaultNoteIndex = Map<number, VaultNoteEntry>;

interface VaultNoteFiles {
  ignored: TFile[];
  tracked: TFile[];
}

export interface InvalidVaultFile {
  blocks: number;
  path: string;
}

export interface VaultScan {
  ignored: VaultNoteIndex;
  invalidFiles: InvalidVaultFile[];
  invalidIndex: VaultNoteIndex;
  tracked: VaultNoteIndex;
}

export const defaultDeckName = "Default";

export function isIgnoredPath(
  filePath: string,
  ignoredDirectories: string,
): boolean {
  return ignoredDirectories
    .split(",")
    .map((directory) => directory.trim())
    .filter((directory) => directory.length > 0)
    .some(
      (directory) =>
        filePath.startsWith(`${directory}/`) ||
        filePath.startsWith(`${directory}\\`),
    );
}

export function deckForPath(filePath: string): string {
  const folders = filePath.split("/").slice(0, -1);
  return folders.length === 0 ? defaultDeckName : folders.join("::");
}

export function soleVaultPath(
  index: VaultNoteIndex | undefined,
  noteId: number,
): string | undefined {
  const entry = index?.get(noteId);
  return entry?.occurrences === 1 ? entry.paths[0] : undefined;
}

export function noteFileAt(
  vault: Vault,
  index: VaultNoteIndex,
  noteId: number,
): TFile | null {
  const path = soleVaultPath(index, noteId);
  if (path === undefined) {
    return null;
  }
  const file = vault.getAbstractFileByPath(path);
  return file instanceof TFile ? file : null;
}

export function addNoteOccurrence(
  index: VaultNoteIndex,
  noteId: number,
  filePath: string,
): void {
  const entry = index.get(noteId) ?? { occurrences: 0, paths: [] };
  entry.occurrences += 1;
  if (!entry.paths.includes(filePath)) {
    entry.paths.push(filePath);
  }
  index.set(noteId, entry);
}

export function duplicateNoteIds(index: VaultNoteIndex): DuplicateNoteId[] {
  const duplicates: DuplicateNoteId[] = [];
  for (const [noteId, entry] of index) {
    if (entry.occurrences > 1) {
      duplicates.push({ noteId, ...entry });
    }
  }
  return duplicates.sort((first, second) => first.noteId - second.noteId);
}

export function isNoteIdDuplicated(
  index: VaultNoteIndex | undefined,
  noteId: number,
): boolean {
  return (index?.get(noteId)?.occurrences ?? 0) > 1;
}

export function duplicateNoteForId(
  index: VaultNoteIndex,
  noteId: number,
): DuplicateNoteId | undefined {
  const entry = index.get(noteId);
  return entry !== undefined && entry.occurrences > 1
    ? { noteId, ...entry }
    : undefined;
}

const noteIdPattern =
  /(?:^|[,{\n])[ \t]*(?:['"]id['"]|id)[ \t]*:[ \t]*['"]?(\d+)['"]?/gm;

export function extractYamlNoteIds(content: string): number[] {
  const ids: number[] = [];
  const fencePattern = createNoteFencePattern();
  let match: RegExpExecArray | null;
  while ((match = fencePattern.exec(content)) !== null) {
    ids.push(...idsInNoteFormBlock(match[1] ?? ""));
  }
  return ids;
}

function idsInNoteFormBlock(block: string): number[] {
  const ids: number[] = [];
  noteIdPattern.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = noteIdPattern.exec(block)) !== null) {
    ids.push(Number(match[1]));
  }
  return ids;
}

export function extractFileNoteIndex(
  content: string,
  filePath: string,
  vaultNoteIndex: VaultNoteIndex,
): void {
  for (const noteId of extractYamlNoteIds(content)) {
    addNoteOccurrence(vaultNoteIndex, noteId, filePath);
  }
}

export function noteFilesInVault(
  vault: Vault,
  ignoredDirectories: string,
): VaultNoteFiles {
  const files: VaultNoteFiles = { ignored: [], tracked: [] };
  for (const file of vault.getMarkdownFiles()) {
    if (isIgnoredPath(file.path, ignoredDirectories)) {
      files.ignored.push(file);
    } else {
      files.tracked.push(file);
    }
  }
  return files;
}

async function collectNoteIndex(
  files: readonly TFile[],
  readContent: (file: TFile) => Promise<string>,
): Promise<VaultNoteIndex> {
  const vaultNoteIndex: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  for (const file of files) {
    extractFileNoteIndex(await readContent(file), file.path, vaultNoteIndex);
  }
  return vaultNoteIndex;
}

function indexFileNotes(
  content: string,
  filePath: string,
  vaultNoteIndex: VaultNoteIndex,
): InvalidVaultFile | null {
  const blocks = countNoteFormBlocks(content);
  if (blocks > 1) {
    return { blocks, path: filePath };
  }
  extractFileNoteIndex(content, filePath, vaultNoteIndex);
  return null;
}

async function collectTrackedScan(
  files: readonly TFile[],
  readContent: (file: TFile) => Promise<string>,
): Promise<Omit<VaultScan, "ignored">> {
  const tracked: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  const invalidIndex: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  const invalidFiles: InvalidVaultFile[] = [];
  for (const file of files) {
    const content = await readContent(file);
    const invalid = indexFileNotes(content, file.path, tracked);
    if (invalid === null) {
      continue;
    }
    invalidFiles.push(invalid);
    extractFileNoteIndex(content, file.path, invalidIndex);
  }
  return { invalidFiles, invalidIndex, tracked };
}

export function emptyVaultScan(): VaultScan {
  return {
    ignored: new Map(),
    invalidFiles: [],
    invalidIndex: new Map(),
    tracked: new Map(),
  };
}

export async function collectVaultScan(
  vault: Vault,
  ignoredDirectories: string,
  readContent: (file: TFile) => Promise<string> = (file) =>
    vault.cachedRead(file),
): Promise<VaultScan> {
  const files = noteFilesInVault(vault, ignoredDirectories);
  return {
    ignored: await collectNoteIndex(files.ignored, readContent),
    ...(await collectTrackedScan(files.tracked, readContent)),
  };
}

export async function findVaultNoteBlock(
  vault: Vault,
  index: VaultNoteIndex,
  noteId: number,
  yaml: YamlEngine = obsidianYamlEngine,
  readContent: (file: TFile) => Promise<string> = (target) =>
    vault.read(target),
): Promise<YamlNote | null> {
  const path = soleVaultPath(index, noteId);
  if (path === undefined) {
    return null;
  }
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    return null;
  }
  const notes = await readYamlNotes(vault, file, yaml, readContent);
  return notes.find((note) => note.id === noteId) ?? null;
}

export async function ensureFolderExists(
  vault: Vault,
  folderPath: string,
): Promise<void> {
  if (!folderPath) {
    return;
  }
  const parts = folderPath.split("/");
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    if (await vault.getAbstractFileByPath(current)) {
      continue;
    }
    try {
      await vault.createFolder(current);
    } catch {
      return;
    }
  }
}
