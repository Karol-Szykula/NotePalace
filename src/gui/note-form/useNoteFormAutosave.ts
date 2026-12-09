import { useMemo, useRef, useState } from "react";
import {
  type NoteFormFieldKey,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";
import { withField } from "src/gui/note-form/note-form-values";
import { SaveQueue } from "src/gui/note-form/save-queue";
import { useSaveTimer } from "src/gui/note-form/useSaveTimer";
import { t } from "src/i18n";
import type { NoteFormData } from "src/entities/note-form-data";

interface NoteFormAutosaveParams {
  readonly data: NoteFormData;
  readonly formKey: string;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly refs: NoteFormFieldRefs;
}

interface NoteFormAutosave {
  readonly changeField: (key: NoteFormFieldKey, value: string) => void;
  readonly draft: NoteFormData;
  readonly flushSave: () => void;
  readonly saveError: string | null;
}

export function useNoteFormAutosave({
  data,
  formKey,
  onSave,
  refs,
}: NoteFormAutosaveParams): NoteFormAutosave {
  const [draft, setDraft] = useState(data);
  const [saveError, setSaveError] = useState<string | null>(null);
  const draftRef = useRef(draft);
  const onSaveRef = useRef(onSave);
  const hasPendingChange = useRef(false);
  draftRef.current = draft;
  onSaveRef.current = onSave;
  const queue = useMemo(
    () =>
      new SaveQueue({
        onError: () => {
          setSaveError(t("noteForm.saveFailed"));
        },
        onSaved: () => {
          hasPendingChange.current = false;
        },
        save: (next) => onSaveRef.current(next),
      }),
    [],
  );
  const { flushSave, scheduleSave } = useSaveTimer({
    draft: draftRef,
    formKey,
    hasPendingChange,
    queue,
    refs,
  });

  function changeField(key: NoteFormFieldKey, value: string): void {
    const next = withField(draftRef.current, key, value);
    draftRef.current = next;
    setDraft(next);
    hasPendingChange.current = true;
    scheduleSave();
  }

  return { changeField, draft, flushSave, saveError };
}
