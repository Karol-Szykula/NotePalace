import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import {
  createNoteFencePattern,
  parseNoteForm,
  type YamlNote,
} from "src/services/notes/document";
import type { YamlEngine } from "src/services/yaml-engine";

interface NoteFence {
  end: number;
  start: number;
}

export function parseNoteSafely(
  content: string,
  yaml: YamlEngine,
): YamlNote | null {
  try {
    return parseNoteForm(content, yaml);
  } catch {
    return null;
  }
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
      return { end: match.index + match[0].length, start: match.index };
    }
  }
  return null;
}

function withoutFence(content: string, fence: NoteFence): string {
  return (content.slice(0, fence.start) + content.slice(fence.end)).replace(
    /\n{3,}/g,
    "\n\n",
  );
}

export async function fileHasNoteFence(
  vault: Vault,
  path: string,
  noteId: number,
  yaml: YamlEngine,
): Promise<boolean> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    return false;
  }
  const content = await vault.read(file);
  return findNoteFence(content, noteId, yaml) !== null;
}

export async function removeNoteFromFile(
  vault: Vault,
  path: string,
  noteId: number,
  yaml: YamlEngine,
): Promise<boolean> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    return false;
  }
  const content = await vault.read(file);
  const fence = findNoteFence(content, noteId, yaml);
  if (fence === null) {
    return false;
  }
  const updated = withoutFence(content, fence);
  if (updated.trim() === "") {
    await vault.delete(file);
  } else {
    await vault.modify(file, updated);
  }
  return true;
}
