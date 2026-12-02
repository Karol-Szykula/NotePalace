import { TFile } from "obsidian";
import type { MarkdownPostProcessorContext, Vault } from "obsidian";
import { serializeNoteForm } from "src/services/notes/document";
import type { NoteFormData } from "src/entities/note-form-data";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export interface NoteFormSection {
  lineEnd: number;
  lineStart: number;
  sourcePath: string;
}

function readNoteFormSection(
  ctx: MarkdownPostProcessorContext,
  el: HTMLElement,
): NoteFormSection | null {
  const info = ctx.getSectionInfo(el);
  if (!info) {
    return null;
  }
  return {
    lineEnd: info.lineEnd,
    lineStart: info.lineStart,
    sourcePath: ctx.sourcePath,
  };
}

async function readSectionLines(
  vault: Vault,
  section: NoteFormSection,
): Promise<string[] | null> {
  const file = vault.getAbstractFileByPath(section.sourcePath);
  if (!(file instanceof TFile)) {
    return null;
  }
  const content = await vault.read(file);
  return content.split("\n");
}

const fencePrefix = "```";

function isFence(line: string | undefined): boolean {
  return line?.startsWith(fencePrefix) === true;
}

function contentRange(
  lines: readonly string[],
  section: NoteFormSection,
): { end: number; start: number } {
  return {
    end: isFence(lines[section.lineEnd])
      ? section.lineEnd - 1
      : section.lineEnd,
    start: isFence(lines[section.lineStart])
      ? section.lineStart + 1
      : section.lineStart,
  };
}

async function readNoteFormBlock(
  vault: Vault,
  section: NoteFormSection,
): Promise<string | null> {
  const lines = await readSectionLines(vault, section);
  if (!lines) {
    return null;
  }
  const range = contentRange(lines, section);
  return lines.slice(range.start, range.end + 1).join("\n");
}

export async function replaceNoteFormSection(
  vault: Vault,
  section: NoteFormSection,
  data: NoteFormData,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<boolean> {
  const lines = await readSectionLines(vault, section);
  if (!lines) {
    return false;
  }
  const file = vault.getAbstractFileByPath(section.sourcePath);
  if (!(file instanceof TFile)) {
    return false;
  }
  const range = contentRange(lines, section);
  const updated = [
    ...lines.slice(0, range.start),
    ...serializeNoteForm(data, yaml).split("\n"),
    ...lines.slice(range.end + 1),
  ].join("\n");
  await vault.modify(file, updated);
  return true;
}

export interface NoteFormEditTarget {
  readonly ctx: MarkdownPostProcessorContext;
  readonly el: HTMLElement;
  readonly expectedSource: string;
  readonly vault: Vault;
}

export async function saveNoteFormEdit(
  target: NoteFormEditTarget,
  data: NoteFormData,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<string | null> {
  const { ctx, el, expectedSource, vault } = target;
  const section = readNoteFormSection(ctx, el);
  if (!section) {
    return null;
  }
  const current = await readNoteFormBlock(vault, section);
  if (current === null || current !== expectedSource) {
    return null;
  }
  const serialized = serializeNoteForm(data, yaml);
  if (serialized === expectedSource) {
    return serialized;
  }
  const replaced = await replaceNoteFormSection(vault, section, data, yaml);
  return replaced ? serialized : null;
}
