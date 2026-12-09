import { useMemo, useRef, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import {
  type NoteFormElement,
  type NoteFormFieldKey,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";
import { noteFormClasses } from "src/gui/note-form/classes";
import { NoteFormFieldsRows } from "src/gui/note-form/NoteFormFieldsRows";
import { type RenderMarkdown } from "src/gui/note-form/NoteFormRow";
import { useNoteFormAutosave } from "src/gui/note-form/useNoteFormAutosave";
import { useNoteFormEditing } from "src/gui/note-form/useNoteFormEditing";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

export type { RenderMarkdown } from "src/gui/note-form/NoteFormRow";

export interface NoteFormFieldsProps {
  readonly className?: string | undefined;
  readonly data: NoteFormData;
  readonly formKey?: string | undefined;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

export function NoteFormFields({
  className,
  data,
  formKey = "note-form",
  onSave,
  renderMarkdown,
  shape,
}: NoteFormFieldsProps): JSX.Element {
  const primaryRef = useRef<NoteFormElement | null>(null);
  const secondaryRef = useRef<NoteFormElement | null>(null);
  const tagsRef = useRef<NoteFormElement | null>(null);
  const refs = useMemo<NoteFormFieldRefs>(
    () => ({
      primary: primaryRef,
      secondary: secondaryRef,
      tags: tagsRef,
    }),
    [],
  );
  const { changeField, draft, flushSave, saveError } = useNoteFormAutosave({
    data,
    formKey,
    onSave,
    refs,
  });
  const { editingField, startEditing, stopEditing } = useNoteFormEditing({
    flushSave,
    formKey,
    refs,
  });

  function setElement(
    key: NoteFormFieldKey,
    element: NoteFormElement | null,
  ): void {
    if (key === "primary") {
      primaryRef.current = element;
    } else if (key === "secondary") {
      secondaryRef.current = element;
    } else {
      tagsRef.current = element;
    }
  }

  return (
    <div className={mergeClasses(noteFormClasses.form, className)}>
      {saveError === null ? null : (
        <span className={noteFormClasses.error}>{saveError}</span>
      )}
      <NoteFormFieldsRows
        draft={draft}
        editingField={editingField}
        onBlur={stopEditing}
        onChange={changeField}
        onElement={setElement}
        onReadClick={startEditing}
        renderMarkdown={renderMarkdown}
        shape={shape}
      />
    </div>
  );
}
