import type { NoteFormData } from "src/entities/note-form-data";
import type { NoteFormFieldKey } from "src/gui/note-form/focus-store";

export function withField(
  data: NoteFormData,
  key: NoteFormFieldKey,
  value: string,
): NoteFormData {
  if (key === "primary") {
    return { ...data, front: value };
  }
  if (key === "secondary") {
    return { ...data, back: value };
  }
  return { ...data, tags: value };
}

export function fieldValue(data: NoteFormData, key: NoteFormFieldKey): string {
  if (key === "primary") {
    return data.front;
  }
  if (key === "secondary") {
    return data.back;
  }
  return data.tags;
}
