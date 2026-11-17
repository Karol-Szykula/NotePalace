import { useCallback } from "react";
import type { JSX } from "react";
import type { FieldMapping } from "src/entities/field-mapping";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedBlockedModel } from "src/services/commands/sync/scan";
import type { SyncMappingModel } from "./components/SyncMappingList";
import { summaryForReport } from "./components/SyncSummary";
import { rowsForPlan } from "./rows";
import { SyncDialog, type SyncDialogPhase } from "./SyncDialog";
import { useMappingScreen } from "./useMappingScreen";
import { usePlanLoader } from "./usePlanLoader";

export interface SyncDialogActions {
  readonly mappingModels: (
    blocked: readonly PlannedBlockedModel[],
  ) => Promise<SyncMappingModel[]>;
  readonly plan: (onScanned: (scanned: number) => void) => Promise<SyncPlan>;
  readonly saveMappings: (
    models: readonly SyncMappingModel[],
    mappings: Record<string, FieldMapping>,
  ) => Promise<void>;
}

export interface SyncDialogHostProps {
  readonly actions: SyncDialogActions;
  readonly onClose: () => void;
}

function phaseFor(
  plan: SyncPlan | null,
  failure: string | null,
  scanned: number,
  onRetry: () => void,
  onMapFields: (() => void) | undefined,
): SyncDialogPhase {
  if (failure !== null) {
    return { kind: "failed", onRetry, reason: failure };
  }
  if (plan !== null) {
    return {
      kind: "review",
      onMapFields,
      report: plan.report,
      rows: rowsForPlan(plan),
    };
  }
  return { kind: "scanning", scanned };
}

export function SyncDialogHost({
  actions,
  onClose,
}: SyncDialogHostProps): JSX.Element {
  const loader = usePlanLoader(actions.plan);
  const { saveMappings } = actions;
  const { reload } = loader;
  const save = useCallback(
    async (
      models: readonly SyncMappingModel[],
      mappings: Record<string, FieldMapping>,
    ): Promise<void> => {
      await saveMappings(models, mappings);
      reload();
    },
    [reload, saveMappings],
  );
  const mapping = useMappingScreen(
    actions.mappingModels,
    loader.plan,
    loader.reportFailure,
    save,
  );
  const onMapFields =
    loader.plan !== null && loader.plan.blockedModels.length > 0
      ? mapping.open
      : undefined;
  const phase = phaseFor(
    loader.plan,
    loader.failure,
    loader.scanned,
    loader.retry,
    onMapFields,
  );
  const summary =
    loader.plan === null ? undefined : summaryForReport(loader.plan.report);

  return (
    <SyncDialog
      onClose={onClose}
      phase={phase}
      summary={summary}
      view={mapping.view}
    />
  );
}
