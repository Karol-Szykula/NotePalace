import { useEffect, useRef, useState, type FocusEvent } from "react";
import {
  clearPendingFocus,
  focusField,
  focusPending,
  pendingFieldFor,
  type NoteFormElement,
  type NoteFormFieldKey,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";

const focusGraceMs = 2_000;

interface NoteFormEditingParams {
  readonly flushSave: () => void;
  readonly formKey: string;
  readonly refs: NoteFormFieldRefs;
}

interface NoteFormEditing {
  readonly editingField: NoteFormFieldKey | null;
  readonly startEditing: (key: NoteFormFieldKey) => void;
  readonly stopEditing: (event: FocusEvent<NoteFormElement>) => void;
}

export function useNoteFormEditing({
  flushSave,
  formKey,
  refs,
}: NoteFormEditingParams): NoteFormEditing {
  const [editingField, setEditingField] = useState<NoteFormFieldKey | null>(
    () => pendingFieldFor(formKey),
  );
  const graceTimer = useRef<number | null>(null);

  useEffect(() => {
    if (editingField === null) {
      return;
    }
    if (pendingFieldFor(formKey) === editingField) {
      focusPending(formKey, refs);
      return;
    }
    focusField(editingField, refs);
  }, [editingField, formKey, refs]);

  function cancelGraceTimer(): void {
    if (graceTimer.current === null) {
      return;
    }
    window.clearTimeout(graceTimer.current);
    graceTimer.current = null;
  }

  function startEditing(key: NoteFormFieldKey): void {
    cancelGraceTimer();
    clearPendingFocus(formKey);
    setEditingField(key);
  }

  function stopEditing(event: FocusEvent<NoteFormElement>): void {
    flushSave();
    setEditingField(null);
    cancelGraceTimer();
    if (event.relatedTarget !== null && event.relatedTarget !== document.body) {
      clearPendingFocus(formKey);
      return;
    }
    graceTimer.current = window.setTimeout(() => {
      graceTimer.current = null;
      clearPendingFocus(formKey);
    }, focusGraceMs);
  }

  useEffect(() => {
    return () => {
      cancelGraceTimer();
    };
  }, []);

  return { editingField, startEditing, stopEditing };
}
