import { useEffect, useMemo, useRef, useState } from "react";
import type {
  NoteFormEditorActive,
  NoteFormEditorHost,
} from "src/gui/note-form/editor-host";
import { withField } from "src/gui/note-form/note-form-values";
import { SaveQueue } from "src/gui/note-form/save-queue";
import { useEditorSaveTimer } from "src/gui/note-form/useEditorSaveTimer";
import { t } from "src/i18n";
import type { NoteFormData } from "src/entities/note-form-data";

interface EditorDraft {
  readonly change: (
    fieldKey: NoteFormEditorActive["fieldKey"],
    value: string,
  ) => void;
  readonly draft: NoteFormData;
  readonly flushSave: () => void;
  readonly saveError: string | null;
}

export function useEditorDraft(
  active: NoteFormEditorActive,
  host: NoteFormEditorHost,
): EditorDraft {
  const [draft, setDraft] = useState(active.data);
  const [saveError, setSaveError] = useState<string | null>(null);
  const draftRef = useRef(draft);
  const hasPendingChange = useRef(false);
  const isMounted = useRef(true);
  const saveRef = useRef(active.onSave);
  draftRef.current = draft;
  saveRef.current = active.onSave;
  const queue = useMemo(
    () =>
      new SaveQueue({
        onError: () => {
          if (isMounted.current) {
            setSaveError(t("noteForm.saveFailed"));
          }
        },
        onSaved: () => {
          hasPendingChange.current = false;
        },
        save: (data) => saveRef.current(data),
      }),
    [],
  );
  const { flushSave, scheduleSave } = useEditorSaveTimer({
    draft: draftRef,
    hasPendingChange,
    queue,
  });

  useEffect(() => {
    host.setFlush(active.formKey, flushSave);
    return () => {
      host.setFlush(active.formKey, null);
    };
  }, [active.formKey, flushSave, host]);

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  function change(
    fieldKey: NoteFormEditorActive["fieldKey"],
    value: string,
  ): void {
    const next = withField(draftRef.current, fieldKey, value);
    draftRef.current = next;
    setDraft(next);
    setSaveError(null);
    host.rememberDraft(active.formInstance, next);
    hasPendingChange.current = true;
    scheduleSave();
  }

  return { change, draft, flushSave, saveError };
}
