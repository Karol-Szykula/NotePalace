import { useCallback, useState } from "react";
import type { FieldMapping } from "src/entities/field-mapping";
import { describeError } from "src/utils";
import { logFailure } from "./log-failure";
import type { SyncMappingModel } from "./components/SyncMappingList";

interface MappingSave {
  readonly isSaving: boolean;
  readonly onDismissSaveFailure: () => void;
  readonly onSave: () => void;
  readonly saveFailure: string | null;
}

export function useMappingSave(
  save: (
    models: readonly SyncMappingModel[],
    mappings: Record<string, FieldMapping>,
  ) => Promise<void>,
  models: SyncMappingModel[] | null,
  mappings: Record<string, FieldMapping>,
  onSuccess: () => void,
): MappingSave {
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailure, setSaveFailure] = useState<string | null>(null);

  const onSave = useCallback((): void => {
    if (models === null || isSaving) {
      return;
    }
    setIsSaving(true);
    void save(models, mappings).then(
      () => {
        setIsSaving(false);
        setSaveFailure(null);
        onSuccess();
      },
      (error: unknown) => {
        setIsSaving(false);
        logFailure("saving the mappings failed", error);
        setSaveFailure(describeError(error));
      },
    );
  }, [isSaving, models, mappings, onSuccess, save]);

  const onDismissSaveFailure = useCallback((): void => {
    setSaveFailure(null);
  }, []);

  return { isSaving, onDismissSaveFailure, onSave, saveFailure };
}
