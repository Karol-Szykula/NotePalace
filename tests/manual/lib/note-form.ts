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
  id: number;
  model: string;
}

function fencePattern(): RegExp {
  return new RegExp(
    `\`\`\`${noteFormLanguage}[^\\n]*\\n([\\s\\S]*?)\\n\`\`\``,
    "g",
  );
}

export function hasNoteForm(source: string): boolean {
  return fencePattern().test(source);
}

export function serializeNoteForm(form: ManualNoteForm): string {
  const body = JSON.stringify(
    {
      back: form.back,
      front: form.front,
      id: form.id,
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

function noteId(value: unknown): number {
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
    forms.push({
      back: text(parsed["back"] ?? "", "note-form back"),
      front: text(parsed["front"] ?? "", "note-form front"),
      id: noteId(parsed["id"]),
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
  content: ManualNoteContent | null,
  mediaBytes: ReadonlyMap<string, Buffer>,
): Promise<{ hash: string; mediaHash: string }> {
  const baseline =
    note.ledger === "dirty" ? note.content : (content ?? note.content);
  return {
    hash: await computeContentHash(
      baseline.front,
      baseline.back,
      baseline.tags,
      note.model,
    ),
    mediaHash: await mediaHashOf(
      mediaInContent(baseline, note.media ?? []),
      mediaBytes,
    ),
  };
}

export function noteFileName(front: string, id: number): string {
  const stem = front
    .replace(/!\[\[[^\]]*\]\]/g, "")
    .replace(/<[^>\n]*>/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  return `${stem || "note"}-${String(id)}.md`;
}
