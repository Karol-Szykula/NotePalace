import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { NoteFormFieldsRows } from "src/gui/note-form/NoteFormFieldsRows";
import { type RenderMarkdown } from "src/gui/note-form/NoteFormRow";
import { useNoteFormHosting } from "src/gui/note-form/useNoteFormHosting";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

export type { RenderMarkdown } from "src/gui/note-form/NoteFormRow";

export interface NoteFormFieldsProps {
  readonly className?: string | undefined;
  readonly data: NoteFormData;
  readonly editorHost?: NoteFormEditorHost | undefined;
  readonly formKey?: string | undefined;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

export function NoteFormFields({
  className,
  data,
  editorHost,
  formKey = "note-form",
  onSave,
  renderMarkdown,
  shape,
}: NoteFormFieldsProps): JSX.Element {
  const {
    data: displayData,
    isHosted,
    openEditor,
    placeholderHeight,
    rootRef,
  } = useNoteFormHosting({
    data,
    editorHost,
    formKey,
    onSave,
    renderMarkdown,
    shape,
  });
  const rootClassName = isHosted
    ? mergeClasses(noteFormClasses.placeholder, className)
    : mergeClasses(noteFormClasses.form, className);
  const rootStyle =
    isHosted && placeholderHeight !== undefined
      ? { height: `${placeholderHeight}px` }
      : undefined;

  return (
    <div
      className={rootClassName}
      data-note-form-form={formKey}
      ref={rootRef}
      style={rootStyle}
    >
      {isHosted ? null : (
        <NoteFormFieldsRows
          data={displayData}
          formKey={formKey}
          onReadClick={openEditor}
          renderMarkdown={renderMarkdown}
          shape={shape}
        />
      )}
    </div>
  );
}
