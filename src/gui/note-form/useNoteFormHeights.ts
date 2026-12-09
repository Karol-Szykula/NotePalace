import { useState } from "react";
import {
  pendingFieldFor,
  pendingHeightFor,
  type NoteFormFieldKey,
} from "src/gui/note-form/focus-store";

type NoteFormHeightKey = Exclude<NoteFormFieldKey, "tags">;

export type NoteFormFieldHeights = Partial<Record<NoteFormHeightKey, number>>;

interface NoteFormHeights {
  readonly fieldHeights: NoteFormFieldHeights;
  readonly startEditingWithHeight: (
    key: NoteFormFieldKey,
    height?: number,
  ) => void;
}

function isHeightKey(key: NoteFormFieldKey): key is NoteFormHeightKey {
  return key !== "tags";
}

function initialHeights(formKey: string): NoteFormFieldHeights {
  const key = pendingFieldFor(formKey);
  if (key === null || !isHeightKey(key)) {
    return {};
  }
  const height = pendingHeightFor(formKey, key);
  if (height === undefined || height <= 0) {
    return {};
  }
  return { [key]: Math.ceil(height) };
}

export function useNoteFormHeights(
  formKey: string,
  startEditing: (key: NoteFormFieldKey) => void,
): NoteFormHeights {
  const [fieldHeights, setFieldHeights] = useState<NoteFormFieldHeights>(() =>
    initialHeights(formKey),
  );

  function startEditingWithHeight(
    key: NoteFormFieldKey,
    height?: number,
  ): void {
    if (height !== undefined && height > 0 && isHeightKey(key)) {
      const nextHeight = Math.ceil(height);
      setFieldHeights((current) => ({ ...current, [key]: nextHeight }));
    }
    startEditing(key);
  }

  return { fieldHeights, startEditingWithHeight };
}
