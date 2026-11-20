import { useCallback, useState } from "react";
import type { JSX } from "react";
import type {
  ConflictChoice,
  ConflictDecisions,
} from "src/entities/conflict-choice";
import type { FieldMapping } from "src/entities/field-mapping";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedBlockedModel } from "src/services/commands/sync/scan";
import type { SyncMappingModel } from "./components/SyncMappingList";
import {
  summaryForReport,
  type SyncSummaryCounts,
} from "./components/SyncSummary";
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

interface PhaseInput {
  readonly decisions: ConflictDecisions;
  readonly failure: string | null;
  readonly onConflictChoice: (noteId: number, choice: ConflictChoice) => void;
  readonly onMapFields: (() => void) | undefined;
  readonly onRetry: () => void;
  readonly plan: SyncPlan | null;
  readonly scanned: number;
}

interface ConflictDecisionsState {
  readonly decisions: ConflictDecisions;
  readonly reset: () => void;
  readonly select: (noteId: number, choice: ConflictChoice) => void;
}

function failedPhase(failure: string, onRetry: () => void): SyncDialogPhase {
  return { kind: "failed", onRetry, reason: failure };
}

function reviewPhase(
  plan: SyncPlan,
  decisions: ConflictDecisions,
  onConflictChoice: (noteId: number, choice: ConflictChoice) => void,
  onMapFields: (() => void) | undefined,
): SyncDialogPhase {
  return {
    kind: "review",
    onConflictChoice,
    onMapFields,
    report: plan.report,
    rows: rowsForPlan(plan, decisions),
  };
}

function scanningPhase(scanned: number): SyncDialogPhase {
  return { kind: "scanning", scanned };
}

function phaseFor(input: PhaseInput): SyncDialogPhase {
  if (input.failure !== null) {
    return failedPhase(input.failure, input.onRetry);
  }
  if (input.plan !== null) {
    return reviewPhase(
      input.plan,
      input.decisions,
      input.onConflictChoice,
      input.onMapFields,
    );
  }
  return scanningPhase(input.scanned);
}

function mapFieldsActionFor(
  plan: SyncPlan | null,
  openMapping: () => void,
): (() => void) | undefined {
  return plan !== null && plan.blockedModels.length > 0
    ? openMapping
    : undefined;
}

function summaryForPlan(plan: SyncPlan | null): SyncSummaryCounts | undefined {
  return plan === null ? undefined : summaryForReport(plan.report);
}

function useConflictDecisions(): ConflictDecisionsState {
  const [decisions, setDecisions] = useState<ConflictDecisions>({});
  const reset = useCallback((): void => {
    setDecisions({});
  }, []);
  const select = useCallback((noteId: number, choice: ConflictChoice): void => {
    setDecisions((current) => ({ ...current, [noteId]: choice }));
  }, []);
  return { decisions, reset, select };
}

export function SyncDialogHost({
  actions,
  onClose,
}: SyncDialogHostProps): JSX.Element {
  const loader = usePlanLoader(actions.plan);
  const { decisions, reset, select } = useConflictDecisions();
  const { saveMappings } = actions;
  const { reload, retry } = loader;
  const retryPlan = useCallback((): void => {
    reset();
    retry();
  }, [reset, retry]);
  const save = useCallback(
    async (
      models: readonly SyncMappingModel[],
      mappings: Record<string, FieldMapping>,
    ): Promise<void> => {
      await saveMappings(models, mappings);
      reset();
      reload();
    },
    [reload, reset, saveMappings],
  );
  const mapping = useMappingScreen(
    actions.mappingModels,
    loader.plan,
    loader.reportFailure,
    save,
  );
  const onMapFields = mapFieldsActionFor(loader.plan, mapping.open);
  const phase = phaseFor({
    decisions,
    failure: loader.failure,
    onConflictChoice: select,
    onMapFields,
    onRetry: retryPlan,
    plan: loader.plan,
    scanned: loader.scanned,
  });
  const summary = summaryForPlan(loader.plan);

  return (
    <SyncDialog
      onClose={onClose}
      phase={phase}
      summary={summary}
      view={mapping.view}
    />
  );
}
