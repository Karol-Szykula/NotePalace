import type { FocusEvent, JSX } from "react";
import type {
  NoteFormElement,
  NoteFormFieldKey,
} from "src/gui/note-form/focus-store";
import {
  NoteFormRow,
  NoteFormTagsRow,
  type RenderMarkdown,
} from "src/gui/note-form/NoteFormRow";
import { fieldValue } from "src/gui/note-form/note-form-values";
import type { NoteFormFieldHeights } from "src/gui/note-form/useNoteFormHeights";
import { t } from "src/i18n";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

interface NoteFormFieldsRowsProps {
  readonly draft: NoteFormData;
  readonly editingField: NoteFormFieldKey | null;
  readonly fieldHeights: NoteFormFieldHeights;
  readonly onBlur: (event: FocusEvent<NoteFormElement>) => void;
  readonly onChange: (key: NoteFormFieldKey, value: string) => void;
  readonly onElement: (
    key: NoteFormFieldKey,
    element: NoteFormElement | null,
  ) => void;
  readonly onReadClick: (key: NoteFormFieldKey, height?: number) => void;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

export function NoteFormFieldsRows({
  draft,
  editingField,
  fieldHeights,
  onBlur,
  onChange,
  onElement,
  onReadClick,
  renderMarkdown,
  shape,
}: NoteFormFieldsRowsProps): JSX.Element {
  const values: Record<NoteFormFieldKey, string> = {
    primary: fieldValue(draft, "primary"),
    secondary: fieldValue(draft, "secondary"),
    tags: fieldValue(draft, "tags"),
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
          editing={editingField === row.key}
          id={row.id}
          isMultiline
          key={row.key}
          label={row.label}
          minHeight={fieldHeights[row.key]}
          onBlur={onBlur}
          onChange={(value) => onChange(row.key, value)}
          onElement={(element) => onElement(row.key, element)}
          onReadClick={(height) => onReadClick(row.key, height)}
          renderMarkdown={renderMarkdown}
          value={values[row.key]}
        />
      ))}
      <NoteFormTagsRow
        editing={editingField === "tags"}
        onBlur={onBlur}
        onChange={(value) => onChange("tags", value)}
        onElement={(element) => onElement("tags", element)}
        onReadClick={() => onReadClick("tags")}
        value={values.tags}
      />
    </>
  );
}
