import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import { readYamlNotes } from "src/services/notes/document";
import { createNoteFencePattern } from "src/services/notes/document";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import type { YamlNote } from "src/services/notes/document";

export type VaultNoteIndex = Map<number, string>;

interface VaultNoteFiles {
  ignored: TFile[];
  tracked: TFile[];
}

export interface VaultNoteIndexes {
  ignored: VaultNoteIndex;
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

export function noteFileAt(
  vault: Vault,
  index: VaultNoteIndex,
  noteId: number,
): TFile | null {
  const path = index.get(noteId);
  if (path === undefined) {
    return null;
  }
  const file = vault.getAbstractFileByPath(path);
  return file instanceof TFile ? file : null;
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
    vaultNoteIndex.set(noteId, filePath);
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
  const vaultNoteIndex: VaultNoteIndex = new Map<number, string>();
  for (const file of files) {
    extractFileNoteIndex(await readContent(file), file.path, vaultNoteIndex);
  }
  return vaultNoteIndex;
}

export async function collectVaultNoteIndex(
  vault: Vault,
  ignoredDirectories: string,
  readContent: (file: TFile) => Promise<string> = (file) =>
    vault.cachedRead(file),
): Promise<VaultNoteIndex> {
  return collectNoteIndex(
    noteFilesInVault(vault, ignoredDirectories).tracked,
    readContent,
  );
}

export async function collectVaultNoteIndexes(
  vault: Vault,
  ignoredDirectories: string,
  readContent: (file: TFile) => Promise<string> = (file) =>
    vault.cachedRead(file),
): Promise<VaultNoteIndexes> {
  const files = noteFilesInVault(vault, ignoredDirectories);
  return {
    ignored: await collectNoteIndex(files.ignored, readContent),
    tracked: await collectNoteIndex(files.tracked, readContent),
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
  const path = index.get(noteId);
  if (!path) {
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
