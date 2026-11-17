import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedBlockedModel } from "src/services/commands/sync/scan";
import {
  presetFieldMapping,
  type FieldMapping,
} from "src/entities/field-mapping";
import { logFailure } from "./log-failure";
import type { SyncMappingModel } from "./components/SyncMappingList";
import type { SyncDialogView } from "./SyncDialog";
import { useMappingEditor } from "./useMappingEditor";
import { useMappingSave } from "./useMappingSave";

interface MappingModels {
  readonly fetch: (blocked: readonly PlannedBlockedModel[]) => Promise<void>;
  readonly models: SyncMappingModel[] | null;
  readonly reset: () => void;
}

interface MappingScreen {
  readonly open: () => void;
  readonly view: SyncDialogView | undefined;
}

function presetMappingsFor(
  models: readonly SyncMappingModel[],
): Record<string, FieldMapping> {
  const mappings: Record<string, FieldMapping> = {};
  for (const model of models) {
    mappings[model.modelName] = presetFieldMapping(model.fields);
  }
  return mappings;
}

type FetchMappingModels = (
  blocked: readonly PlannedBlockedModel[],
) => Promise<SyncMappingModel[]>;

type SaveMappingModels = (
  models: readonly SyncMappingModel[],
  mappings: Record<string, FieldMapping>,
) => Promise<void>;

function mappingViewFor(
  editor: ReturnType<typeof useMappingEditor>,
  isMapping: boolean,
  mappingModels: MappingModels,
  saveFlow: ReturnType<typeof useMappingSave>,
): SyncDialogView | undefined {
  if (!isMapping || mappingModels.models === null) {
    return undefined;
  }
  return {
    isDirty: editor.isDirty,
    isSaving: saveFlow.isSaving,
    kind: "mapping",
    mappings: editor.mappings,
    models: mappingModels.models,
    onCancel: editor.onCancel,
    onDismissSaveFailure: saveFlow.onDismissSaveFailure,
    onMappingsChange: editor.onMappingsChange,
    onSave: saveFlow.onSave,
    saveFailure: saveFlow.saveFailure,
  };
}

function useMappingModels(
  fetchModels: FetchMappingModels,
  onFailure: (error: unknown) => void,
  onFetched: (models: SyncMappingModel[]) => void,
): MappingModels {
  const [models, setModels] = useState<SyncMappingModel[] | null>(null);
  const latest = useRef(0);

  const fetch = useCallback(
    async (blocked: readonly PlannedBlockedModel[]): Promise<void> => {
      const current = ++latest.current;
      try {
        const fetched = await fetchModels(blocked);
        if (current !== latest.current) {
          return;
        }
        setModels(fetched);
        onFetched(fetched);
      } catch (error) {
        if (current !== latest.current) {
          return;
        }
        logFailure("mapping models failed", error);
        onFailure(error);
      }
    },
    [fetchModels, onFailure, onFetched],
  );

  const reset = useCallback((): void => {
    latest.current += 1;
    setModels(null);
  }, []);

  return { fetch, models, reset };
}

export function useMappingScreen(
  fetchModels: FetchMappingModels,
  plan: SyncPlan | null,
  onFailure: (error: unknown) => void,
  save: SaveMappingModels,
): MappingScreen {
  const [isMapping, setIsMapping] = useState(false);
  const openMapping = useCallback((): void => {
    setIsMapping(true);
  }, []);
  const closeMapping = useCallback((): void => {
    setIsMapping(false);
  }, []);
  const editor = useMappingEditor(closeMapping);
  const onModelsFetched = useCallback(
    (fetched: SyncMappingModel[]): void => {
      editor.seed(presetMappingsFor(fetched));
      openMapping();
    },
    [editor.seed, openMapping],
  );
  const mappingModels = useMappingModels(
    fetchModels,
    onFailure,
    onModelsFetched,
  );

  const onSaved = useCallback((): void => {
    closeMapping();
    mappingModels.reset();
  }, [closeMapping, mappingModels.reset]);
  const saveFlow = useMappingSave(
    save,
    mappingModels.models,
    editor.mappings,
    onSaved,
  );

  const { onDismissSaveFailure } = saveFlow;
  const reset = useCallback((): void => {
    editor.onReset();
    closeMapping();
    mappingModels.reset();
    onDismissSaveFailure();
  }, [closeMapping, editor.onReset, mappingModels.reset, onDismissSaveFailure]);

  useEffect(reset, [plan, reset]);

  const open = useCallback((): void => {
    if (plan === null) {
      return;
    }
    if (mappingModels.models !== null) {
      openMapping();
      return;
    }
    void mappingModels.fetch(plan.blockedModels);
  }, [mappingModels.fetch, mappingModels.models, openMapping, plan]);

  const view = mappingViewFor(editor, isMapping, mappingModels, saveFlow);

  return { open, view };
}
