import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import {
  createNoteFencePattern,
  parseNoteSafely,
  serializeYamlNote,
  type YamlNote,
} from "src/services/notes/document";
import type { YamlEngine } from "src/services/yaml-engine";

interface NoteFence {
  end: number;
  start: number;
}

interface LocatedFence {
  content: string;
  fence: NoteFence;
  file: TFile;
}

function fenceAt(match: RegExpExecArray): NoteFence {
  return { end: match.index + match[0].length, start: match.index };
}

function findNoteFence(
  content: string,
  noteId: number,
  yaml: YamlEngine,
): NoteFence | null {
  const pattern = createNoteFencePattern();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const note = parseNoteSafely(match[1] ?? "", yaml);
    if (note?.id === noteId) {
      return fenceAt(match);
    }
  }
  return null;
}

function withoutExtraBlankLines(content: string): string {
  return content.replace(/\n{3,}/g, "\n\n");
}

function withoutFence(content: string, fence: NoteFence): string {
  return withoutExtraBlankLines(
    content.slice(0, fence.start) + content.slice(fence.end),
  );
}

function markdownFile(vault: Vault, path: string): TFile | null {
  const file = vault.getAbstractFileByPath(path);
  return file instanceof TFile ? file : null;
}

async function locateFence(
  vault: Vault,
  path: string,
  noteId: number,
  yaml: YamlEngine,
): Promise<LocatedFence | null> {
  const file = markdownFile(vault, path);
  if (file === null) {
    return null;
  }
  const content = await vault.read(file);
  const fence = findNoteFence(content, noteId, yaml);
  return fence === null ? null : { content, fence, file };
}

async function writeWithoutFence(
  vault: Vault,
  file: TFile,
  content: string,
): Promise<void> {
  if (content.trim() === "") {
    await vault.delete(file);
    return;
  }
  await vault.modify(file, content);
}

export async function fileHasNoteFence(
  vault: Vault,
  path: string,
  noteId: number,
  yaml: YamlEngine,
): Promise<boolean> {
  return (await locateFence(vault, path, noteId, yaml)) !== null;
}

export async function removeNoteFromFile(
  vault: Vault,
  path: string,
  noteId: number,
  yaml: YamlEngine,
): Promise<boolean> {
  const located = await locateFence(vault, path, noteId, yaml);
  if (located === null) {
    return false;
  }
  await writeWithoutFence(
    vault,
    located.file,
    withoutFence(located.content, located.fence),
  );
  return true;
}

export async function replaceNoteInFile(
  vault: Vault,
  path: string,
  note: YamlNote,
  yaml: YamlEngine,
): Promise<boolean> {
  const located = await locateFence(vault, path, note.id ?? -1, yaml);
  if (located === null) {
    return false;
  }
  const content =
    located.content.slice(0, located.fence.start) +
    serializeYamlNote(note, yaml) +
    located.content.slice(located.fence.end);
  await vault.modify(located.file, content);
  return true;
}
