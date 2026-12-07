import { isRecord } from "src/conf/guards";
import { noteFormLanguage } from "src/conf/constants";
import type { MediaEntry } from "src/entities/media";
import { computeContentHash } from "src/services/notes/content-hash";
import { combineMediaHash } from "src/services/notes/media-hash";
import {
  mediaInContent,
  type ManualNote,
  type ManualNoteContent,
} from "./fixtures";

export interface ManualNoteForm extends ManualNoteContent {
  id?: number;
  model: string;
}

function fencePattern(): RegExp {
  return new RegExp(
    `\`\`\`${noteFormLanguage}[^\\n]*\\n([\\s\\S]*?)\\n\`\`\``,
    "g",
  );
}

export function serializeNoteForm(form: ManualNoteForm): string {
  const body = JSON.stringify(
    {
      back: form.back,
      front: form.front,
      ...(form.id === undefined ? {} : { id: form.id }),
      model: form.model,
      tags: form.tags,
    },
    null,
    2,
  );
  return `\`\`\`${noteFormLanguage}\n${body}\n\`\`\`\n`;
}

function text(value: unknown, context: string): string {
  if (typeof value !== "string") {
    throw new Error(`${context} must be a string`);
  }
  return value;
}

function optionalNoteId(value: unknown): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "number" && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isInteger(parsed)) {
      return parsed;
    }
  }
  throw new Error("note-form id must be an integer");
}

export function parseNoteForms(source: string): ManualNoteForm[] {
  const forms: ManualNoteForm[] = [];
  const pattern = fencePattern();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const body = match[1] ?? "";
    const parsed = JSON.parse(body) as unknown;
    if (!isRecord(parsed)) {
      throw new Error("note-form body must be an object");
    }
    const id = optionalNoteId(parsed["id"]);
    forms.push({
      back: text(parsed["back"] ?? "", "note-form back"),
      front: text(parsed["front"] ?? "", "note-form front"),
      ...(id === undefined ? {} : { id }),
      model: text(parsed["model"] ?? "Basic", "note-form model"),
      tags: text(parsed["tags"] ?? "", "note-form tags"),
    });
  }
  return forms;
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  return copy.buffer;
}

async function mediaHashOf(
  names: readonly string[],
  bytesByName: ReadonlyMap<string, Buffer>,
): Promise<string> {
  const entries: MediaEntry[] = [];
  for (const name of names) {
    const bytes = bytesByName.get(name);
    if (bytes === undefined) {
      throw new Error(`media ${name} has no bytes`);
    }
    entries.push({ bytes: toArrayBuffer(bytes), name });
  }
  return await combineMediaHash(entries);
}

export async function noteHashes(
  note: ManualNote,
  content: ManualNoteContent,
  mediaBytes: ReadonlyMap<string, Buffer>,
): Promise<{ hash: string; mediaHash: string }> {
  return {
    hash: await computeContentHash(
      content.front,
      content.back,
      content.tags,
      note.model,
    ),
    mediaHash: await mediaHashOf(
      mediaInContent(content, note.media ?? []),
      mediaBytes,
    ),
  };
}

export function noteFileName(front: string, id?: number): string {
  const stem = front
    .replace(/!\[\[[^\]]*\]\]/g, "")
    .replace(/<[^>\n]*>/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  const suffix = id === undefined ? "" : `-${String(id)}`;
  return `${stem || "note"}${suffix}.md`;
}
