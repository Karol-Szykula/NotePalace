import type { JSX } from "react";
import {
  assignFieldTarget,
  type FieldMapping,
  type FieldTarget,
  presetFieldMapping,
} from "src/entities/field-mapping";
import type { DeckModel } from "src/services/notes/fields";
import { syncDialogClasses } from "../classes";
import { ModelFields } from "./ModelFields";
import { SyncSection } from "./SyncSection";

export interface SyncMappingModel extends DeckModel {
  readonly count: number;
  readonly id: string;
}

export interface SyncMappingListProps {
  readonly mappings: Record<string, FieldMapping>;
  readonly models: readonly SyncMappingModel[];
  readonly onMappingsChange: (mappings: Record<string, FieldMapping>) => void;
}

export function SyncMappingList({
  mappings,
  models,
  onMappingsChange,
}: SyncMappingListProps): JSX.Element {
  return (
    <div className={syncDialogClasses.body}>
      {models.map((model) => {
        const mapping =
          mappings[model.modelName] ?? presetFieldMapping(model.fields);
        const onTargetChange = (field: string, target: FieldTarget): void => {
          onMappingsChange({
            ...mappings,
            [model.modelName]: assignFieldTarget(mapping, field, target),
          });
        };

        return (
          <SyncSection
            count={model.count}
            isOpenByDefault
            key={model.id}
            title={model.modelName}
          >
            <ModelFields
              mapping={mapping}
              model={model}
              onTargetChange={onTargetChange}
            />
          </SyncSection>
        );
      })}
    </div>
  );
}
