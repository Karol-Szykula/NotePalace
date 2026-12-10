import { useEffect, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import {
  NoteFormFieldsRows,
  type NoteFormReadClick,
} from "src/gui/note-form/NoteFormFieldsRows";
import { type RenderMarkdown } from "src/gui/note-form/NoteFormRow";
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
  useEffect(() => {
    if (editorHost === undefined) {
      return;
    }
    editorHost.register(formKey, onSave);
    editorHost.refreshAnchor(formKey);
    return () => {
      editorHost.unregister(formKey);
    };
  }, [editorHost, formKey, onSave]);

  const openEditor: NoteFormReadClick = (
    key: NoteFormFieldKey,
    anchor: HTMLElement,
    inputId: string,
    label: string,
    isMultiline: boolean,
  ): void => {
    editorHost?.open({
      anchor,
      data,
      fieldKey: key,
      formKey,
      inputId,
      isMultiline,
      label,
      onSave,
    });
  };

  return (
    <div className={mergeClasses(noteFormClasses.form, className)}>
      <NoteFormFieldsRows
        data={data}
        formKey={formKey}
        onReadClick={openEditor}
        renderMarkdown={renderMarkdown}
        shape={shape}
      />
    </div>
  );
}
