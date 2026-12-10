import type { JSX } from "react";
import { basicModelName } from "src/conf/constants";
import type { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import {
  NoteFormFields,
  type RenderMarkdown,
} from "src/gui/note-form/NoteFormFields";
import { noteShapeFor } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

const basicShape = noteShapeFor(basicModelName);

export interface BasicNoteFormProps {
  readonly className?: string | undefined;
  readonly data: NoteFormData;
  readonly editorHost?: NoteFormEditorHost | undefined;
  readonly formKey?: string | undefined;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
}

export function BasicNoteForm({
  className,
  data,
  editorHost,
  formKey,
  onSave,
  renderMarkdown,
}: BasicNoteFormProps): JSX.Element {
  return (
    <NoteFormFields
      className={className}
      data={data}
      editorHost={editorHost}
      formKey={formKey}
      onSave={onSave}
      renderMarkdown={renderMarkdown}
      shape={basicShape}
    />
  );
}
