import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedBlockedModel } from "src/services/commands/sync/scan";
import { logger } from "src/services/logger";
import type { SyncMappingModel } from "./components/SyncMappingList";
import type { SyncDialogView } from "./SyncDialog";
import { useMappingEditor } from "./useMappingEditor";

interface MappingModels {
  readonly fetch: (blocked: readonly PlannedBlockedModel[]) => Promise<void>;
  readonly models: SyncMappingModel[] | null;
  readonly reset: () => void;
}

interface MappingScreen {
  readonly open: () => void;
  readonly view: SyncDialogView | undefined;
}

function logMappingFailure(error: unknown): void {
  logger.error(
    "mapping models failed",
    error instanceof Error ? error.stack : error,
  );
}

function useMappingModels(
  fetchModels: (
    blocked: readonly PlannedBlockedModel[],
  ) => Promise<SyncMappingModel[]>,
  onFailure: (error: unknown) => void,
  onFetched: () => void,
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
        onFetched();
      } catch (error) {
        if (current !== latest.current) {
          return;
        }
        logMappingFailure(error);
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
  fetchModels: (
    blocked: readonly PlannedBlockedModel[],
  ) => Promise<SyncMappingModel[]>,
  plan: SyncPlan | null,
  onFailure: (error: unknown) => void,
): MappingScreen {
  const [isMapping, setIsMapping] = useState(false);
  const openMapping = useCallback((): void => {
    setIsMapping(true);
  }, []);
  const closeMapping = useCallback((): void => {
    setIsMapping(false);
  }, []);
  const editor = useMappingEditor(closeMapping);
  const mappingModels = useMappingModels(fetchModels, onFailure, openMapping);

  const reset = useCallback((): void => {
    editor.onReset();
    closeMapping();
    mappingModels.reset();
  }, [closeMapping, editor.onReset, mappingModels.reset]);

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

  const view: SyncDialogView | undefined =
    isMapping && mappingModels.models !== null
      ? {
          isDirty: editor.isDirty,
          kind: "mapping",
          mappings: editor.mappings,
          models: mappingModels.models,
          onCancel: editor.onCancel,
          onMappingsChange: editor.onMappingsChange,
          onSave: editor.onSave,
        }
      : undefined;

  return { open, view };
}
