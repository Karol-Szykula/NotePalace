import type { JSX } from "react";
import { plural } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncMappingModel {
  readonly count: number;
  readonly id: string;
  readonly name: string;
}

export interface SyncMappingListProps {
  readonly models: readonly SyncMappingModel[];
}

export function SyncMappingList({ models }: SyncMappingListProps): JSX.Element {
  return (
    <div className={syncDialogClasses.body}>
      {models.map((model) => (
        <div className={syncDialogClasses.mappingModel} key={model.id}>
          <span className={syncDialogClasses.mappingName}>{model.name}</span>
          <span className={syncDialogClasses.mappingCount}>
            {plural("syncDialog.blockedNotes", model.count)}
          </span>
        </div>
      ))}
    </div>
  );
}
