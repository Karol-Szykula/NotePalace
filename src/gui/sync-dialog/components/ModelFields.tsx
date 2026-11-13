import type { ChangeEvent, JSX } from "react";
import { List, ListRow } from "@shared/components";
import {
  type FieldMapping,
  fieldTargets,
  type FieldTarget,
  skippedTarget,
} from "src/entities/field-mapping";
import { t, type MessageKey } from "src/i18n";
import type { DeckModel } from "src/services/notes/fields";

export interface ModelFieldsProps {
  readonly mapping: FieldMapping;
  readonly model: DeckModel;
  readonly onTargetChange: (field: string, target: FieldTarget) => void;
}

const sampleValuePreviewLength = 60;

const fieldTargetLabels: Record<FieldTarget, MessageKey> = {
  Back: "fieldMapping.targets.back",
  Extra: "fieldMapping.targets.extra",
  Front: "fieldMapping.targets.front",
  Skip: "fieldMapping.targets.skip",
  Text: "fieldMapping.targets.text",
};

export function ModelFields({
  mapping,
  model,
  onTargetChange,
}: ModelFieldsProps): JSX.Element {
  return (
    <List
      columns={[
        t("fieldMapping.columns.field"),
        t("fieldMapping.columns.sample"),
        t("fieldMapping.columns.target"),
      ]}
      columnWidths="minmax(8rem, auto) 1fr auto"
    >
      {model.fields.map((field) => (
        <ListRow
          cells={[
            <strong key="name">{field}</strong>,
            model.sampleValues[field] === undefined ? (
              <span key="sample" />
            ) : (
              <small key="sample">
                {model.sampleValues[field].slice(0, sampleValuePreviewLength)}
              </small>
            ),
            <select
              key="target"
              onChange={(event: ChangeEvent<HTMLSelectElement>) => {
                const target = fieldTargets.find(
                  (option) => option === event.target.value,
                );
                if (target !== undefined) {
                  onTargetChange(field, target);
                }
              }}
              value={mapping[field] ?? skippedTarget}
            >
              {fieldTargets.map((target) => (
                <option key={target} value={target}>
                  {t(fieldTargetLabels[target])}
                </option>
              ))}
            </select>,
          ]}
          key={field}
        />
      ))}
    </List>
  );
}
