import type { JSX, ReactNode } from "react";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import {
  NoteFormRow,
  NoteFormTagsRow,
  type RenderMarkdown,
} from "src/gui/note-form/NoteFormRow";
import { fieldValue } from "src/gui/note-form/note-form-values";
import { t } from "src/i18n";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

export type NoteFormReadClick = (
  key: NoteFormFieldKey,
  anchor: HTMLElement,
  inputId: string,
  label: string,
  isMultiline: boolean,
) => void;

interface NoteFormFieldsRowsProps {
  readonly activeEditor?: ReactNode;
  readonly activeField?: NoteFormFieldKey;
  readonly data: NoteFormData;
  readonly formKey: string;
  readonly onReadClick: NoteFormReadClick;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

export function NoteFormFieldsRows({
  activeEditor,
  activeField,
  data,
  formKey,
  onReadClick,
  renderMarkdown,
  shape,
}: NoteFormFieldsRowsProps): JSX.Element {
  const values: Record<NoteFormFieldKey, string> = {
    primary: fieldValue(data, "primary"),
    secondary: fieldValue(data, "secondary"),
    tags: fieldValue(data, "tags"),
  };
  const rows = [
    {
      id: `note-form-${shape.primaryKey}`,
      key: "primary" as const,
      label: t(shape.primaryLabelKey),
    },
    {
      id: `note-form-${shape.secondaryKey}`,
      key: "secondary" as const,
      label: t(shape.secondaryLabelKey),
    },
  ];
  return (
    <>
      {rows.map((row) => (
        <NoteFormRow
          activeEditor={activeField === row.key ? activeEditor : undefined}
          fieldKey={row.key}
          formKey={formKey}
          key={row.key}
          label={row.label}
          onReadClick={(anchor) =>
            onReadClick(row.key, anchor, row.id, row.label, true)
          }
          renderMarkdown={renderMarkdown}
          value={values[row.key]}
        />
      ))}
      <NoteFormTagsRow
        activeEditor={activeField === "tags" ? activeEditor : undefined}
        formKey={formKey}
        onReadClick={(anchor) =>
          onReadClick(
            "tags",
            anchor,
            "note-form-tags",
            t("noteForm.tags"),
            false,
          )
        }
        value={values.tags}
      />
    </>
  );
}
