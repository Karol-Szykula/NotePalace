import type { JSX } from "react";
import { clozeModelName } from "src/conf/constants";
import {
  NoteFormFields,
  type RenderMarkdown,
} from "src/gui/note-form/NoteFormFields";
import { noteShapeFor } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

const clozeShape = noteShapeFor(clozeModelName);

export interface ClozeNoteFormProps {
  readonly className?: string | undefined;
  readonly data: NoteFormData;
  readonly formKey?: string | undefined;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
}

export function ClozeNoteForm({
  className,
  data,
  formKey,
  onSave,
  renderMarkdown,
}: ClozeNoteFormProps): JSX.Element {
  return (
    <NoteFormFields
      className={className}
      data={data}
      formKey={formKey}
      onSave={onSave}
      renderMarkdown={renderMarkdown}
      shape={clozeShape}
    />
  );
}
