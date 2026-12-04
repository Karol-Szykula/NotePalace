import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import { readYamlNotes } from "src/services/notes/document";
import { deckFolder } from "src/services/vault/paths";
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
  outsideRoot: TFile[];
  tracked: TFile[];
}

export interface InvalidVaultFile {
  blocks: number;
  path: string;
}

export interface VaultScan {
  invalidFiles: InvalidVaultFile[];
  invalidIndex: VaultNoteIndex;
  outsideRoot: VaultNoteIndex;
  tracked: VaultNoteIndex;
}

export const defaultDeckName = "Default";

function normalizedRoot(rootFolder: string): string {
  const trimmed = rootFolder.trim();
  let start = 0;
  let end = trimmed.length;
  while (trimmed[start] === "/") {
    start += 1;
  }
  while (end > start && trimmed[end - 1] === "/") {
    end -= 1;
  }
  return trimmed.slice(start, end);
}

export function isOutsideRoot(filePath: string, rootFolder: string): boolean {
  const root = normalizedRoot(rootFolder);
  if (root.length === 0) {
    return false;
  }
  return !filePath.startsWith(`${root}/`) && !filePath.startsWith(`${root}\\`);
}

export function deckForPath(filePath: string, deckName = ""): string {
  const root = deckFolder(deckName);
  const isInsideRoot =
    root.length === 0 ||
    filePath.startsWith(`${root}/`) ||
    filePath.startsWith(`${root}\\`);
  if (!isInsideRoot) {
    throw new Error(
      `cannot derive a deck for "${filePath}": it is outside the deck folder "${root}"`,
    );
  }
  const relative = root.length > 0 ? filePath.slice(root.length + 1) : filePath;
  const derived = relative.split("/").slice(0, -1).join("::");
  if (deckName === "") {
    return derived.length === 0 ? defaultDeckName : derived;
  }
  return derived.length === 0 ? deckName : `${deckName}::${derived}`;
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

function addNoteOccurrence(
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
  rootFolder: string,
): VaultNoteFiles {
  const files: VaultNoteFiles = { outsideRoot: [], tracked: [] };
  for (const file of vault.getMarkdownFiles()) {
    if (isOutsideRoot(file.path, rootFolder)) {
      files.outsideRoot.push(file);
    } else {
      files.tracked.push(file);
    }
  }
  return files;
}

async function collectNoteIndex(
  files: readonly TFile[],
  readContent: (file: TFile) => Promise<string>,
  report?: (found: number) => void,
): Promise<VaultNoteIndex> {
  const vaultNoteIndex: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  for (const file of files) {
    const known = vaultNoteIndex.size;
    extractFileNoteIndex(await readContent(file), file.path, vaultNoteIndex);
    report?.(vaultNoteIndex.size - known);
  }
  return vaultNoteIndex;
}

function invalidFileFor(
  content: string,
  filePath: string,
): InvalidVaultFile | null {
  const blocks = countNoteFormBlocks(content);
  return blocks > 1 ? { blocks, path: filePath } : null;
}

async function collectTrackedScan(
  files: readonly TFile[],
  readContent: (file: TFile) => Promise<string>,
  report?: (found: number) => void,
): Promise<Omit<VaultScan, "outsideRoot">> {
  const tracked: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  const invalidIndex: VaultNoteIndex = new Map<number, VaultNoteEntry>();
  const invalidFiles: InvalidVaultFile[] = [];
  for (const file of files) {
    const content = await readContent(file);
    const invalid = invalidFileFor(content, file.path);
    const known = tracked.size + invalidIndex.size;
    extractFileNoteIndex(
      content,
      file.path,
      invalid === null ? tracked : invalidIndex,
    );
    report?.(tracked.size + invalidIndex.size - known);
    if (invalid !== null) {
      invalidFiles.push(invalid);
    }
  }
  return { invalidFiles, invalidIndex, tracked };
}

export type ScanProgress = (scanned: number) => void;

export async function collectVaultScan(
  vault: Vault,
  rootFolder: string,
  readContent: (file: TFile) => Promise<string> = (file) =>
    vault.cachedRead(file),
  onScanned?: ScanProgress,
): Promise<VaultScan> {
  const files = noteFilesInVault(vault, rootFolder);
  let scanned = 0;
  const report =
    onScanned === undefined
      ? undefined
      : (found: number): void => {
          scanned += found;
          onScanned(scanned);
        };
  return {
    outsideRoot: await collectNoteIndex(files.outsideRoot, readContent, report),
    ...(await collectTrackedScan(files.tracked, readContent, report)),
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
