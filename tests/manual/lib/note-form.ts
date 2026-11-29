import { isRecord } from "src/conf/guards";
import { noteFormLanguage } from "src/conf/constants";
import type { ManualNoteContent } from "./fixtures";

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

export function noteFileName(front: string, id: number): string {
  const stem = front
    .replace(/!\[\[[^\]]*\]\]/g, "")
    .replace(/<[^>\n]*>/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  return `${stem || "note"}-${String(id)}.md`;
}
