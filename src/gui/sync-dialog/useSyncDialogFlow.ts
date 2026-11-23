import { useCallback, useState } from "react";
import type {
  ConflictChoice,
  ConflictDecisions,
} from "src/entities/conflict-choice";
import type { FieldMapping } from "src/entities/field-mapping";
import type { SyncApplyControl } from "src/services/commands/sync/apply-control";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { pendingDecisionCount } from "src/services/commands/sync/decisions";
import type { PlannedBlockedModel } from "src/services/commands/sync/scan";
import type { SyncMappingModel } from "./components/SyncMappingList";
import type { DeletionConfirmation } from "./components/SyncDeletionConfirmation";
import {
  summaryForReport,
  type SyncSummaryCounts,
} from "./components/SyncSummary";
import { rowsForPlan } from "./rows";
import type { SyncDialogPhase } from "./SyncDialog";
import type { SyncDialogView } from "./SyncDialog";
import { useApplyFlow, type ApplyFlow } from "./useApplyFlow";
import { useDeletionConfirmations } from "./useDeletionConfirmations";
import { useMappingScreen } from "./useMappingScreen";
import { usePlanLoader } from "./usePlanLoader";

export interface SyncDialogActions {
  readonly apply?:
    | ((
        plan: SyncPlan,
        decisions: ConflictDecisions,
        isDeletionConfirmed: boolean,
        control: SyncApplyControl,
      ) => Promise<SyncApplyResult>)
    | undefined;
  readonly mappingModels: (
    blocked: readonly PlannedBlockedModel[],
  ) => Promise<SyncMappingModel[]>;
  readonly plan: (onScanned: (scanned: number) => void) => Promise<SyncPlan>;
  readonly saveMappings: (
    models: readonly SyncMappingModel[],
    mappings: Record<string, FieldMapping>,
  ) => Promise<void>;
}

interface PhaseInput {
  readonly decisions: ConflictDecisions;
  readonly deletionConfirmations: readonly DeletionConfirmation[] | undefined;
  readonly failure: string | null;
  readonly isApplyDisabled: boolean;
  readonly missingDecisions: number;
  readonly onApply: (() => void) | undefined;
  readonly onConflictChoice: (noteId: number, choice: ConflictChoice) => void;
  readonly onMapFields: (() => void) | undefined;
  readonly onRetry: () => void;
  readonly plan: SyncPlan | null;
  readonly scanned: number;
}

interface ReviewDecisionsState {
  readonly decisions: ConflictDecisions;
  readonly reset: () => void;
  readonly select: (noteId: number, choice: ConflictChoice) => void;
}

interface MappingFlow {
  readonly onMapFields: (() => void) | undefined;
  readonly view: SyncDialogView | undefined;
}

export interface SyncDialogFlow {
  readonly onClose: () => void;
  readonly phase: SyncDialogPhase;
  readonly summary: SyncSummaryCounts | undefined;
  readonly view: SyncDialogView | undefined;
}

function failedPhase(failure: string, onRetry: () => void): SyncDialogPhase {
  return { kind: "failed", onRetry, reason: failure };
}

function reviewPhase(
  input: PhaseInput & { readonly plan: SyncPlan },
): SyncDialogPhase {
  return {
    deletionConfirmations: input.deletionConfirmations,
    isApplyDisabled: input.isApplyDisabled,
    kind: "review",
    missingDecisions: input.missingDecisions,
    onApply: input.onApply,
    onConflictChoice: input.onConflictChoice,
    onMapFields: input.onMapFields,
    report: input.plan.report,
    rows: rowsForPlan(input.plan, input.decisions),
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
    return reviewPhase({ ...input, plan: input.plan });
  }
  return scanningPhase(input.scanned);
}

interface ReviewState {
  readonly deletionConfirmations: readonly DeletionConfirmation[] | undefined;
  readonly isApplyDisabled: boolean;
  readonly missingDecisions: number;
  readonly onApply: (() => void) | undefined;
}

function reviewStateFor(
  plan: SyncPlan | null,
  decisions: ConflictDecisions,
  deletionConfirmations: readonly DeletionConfirmation[],
  unconfirmedDestructive: number,
  onApply: (() => void) | undefined,
): ReviewState {
  const missingDecisions =
    plan === null
      ? 0
      : pendingDecisionCount(plan, decisions, unconfirmedDestructive);
  return {
    deletionConfirmations,
    isApplyDisabled: missingDecisions > 0,
    missingDecisions,
    onApply,
  };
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

function useReviewDecisions(): ReviewDecisionsState {
  const [decisions, setDecisions] = useState<ConflictDecisions>({});
  const reset = useCallback((): void => {
    setDecisions({});
  }, []);
  const select = useCallback((noteId: number, choice: ConflictChoice): void => {
    setDecisions((current) => ({ ...current, [noteId]: choice }));
  }, []);
  return {
    decisions,
    reset,
    select,
  };
}

function useMappingFlow(
  actions: SyncDialogActions,
  plan: SyncPlan | null,
  onFailure: (error: unknown) => void,
  onSaved: () => void,
): MappingFlow {
  const save = useCallback(
    async (
      models: readonly SyncMappingModel[],
      mappings: Record<string, FieldMapping>,
    ): Promise<void> => {
      await actions.saveMappings(models, mappings);
      onSaved();
    },
    [actions.saveMappings, onSaved],
  );
  const mapping = useMappingScreen(
    actions.mappingModels,
    plan,
    onFailure,
    save,
  );
  return {
    onMapFields: mapFieldsActionFor(plan, mapping.open),
    view: mapping.view,
  };
}

interface FlowPhaseInput {
  readonly applyFlow: ApplyFlow;
  readonly decisions: ConflictDecisions;
  readonly loader: ReturnType<typeof usePlanLoader>;
  readonly mapping: MappingFlow;
  readonly retryPlan: () => void;
  readonly reviewState: ReviewState;
  readonly select: (noteId: number, choice: ConflictChoice) => void;
}

function flowPhase(input: FlowPhaseInput): SyncDialogPhase {
  const {
    applyFlow,
    decisions,
    loader,
    mapping,
    reviewState,
    retryPlan,
    select,
  } = input;
  return (
    applyFlow.phase ??
    phaseFor({
      ...reviewState,
      decisions,
      failure: loader.failure,
      onConflictChoice: select,
      onMapFields: mapping.onMapFields,
      onRetry: retryPlan,
      plan: loader.plan,
      scanned: loader.scanned,
    })
  );
}

export function useSyncDialogFlow(
  actions: SyncDialogActions,
  onClose: () => void,
): SyncDialogFlow {
  const loader = usePlanLoader(actions.plan);
  const { decisions, reset, select } = useReviewDecisions();
  const deletion = useDeletionConfirmations(loader.plan);
  const { reload, retry } = loader;
  const retryPlan = useCallback((): void => {
    reset();
    deletion.reset();
    retry();
  }, [deletion.reset, reset, retry]);
  const applyFlow = useApplyFlow(
    actions.apply,
    loader.plan,
    decisions,
    deletion.unconfirmed,
    { onClose, retryPlan },
  );
  const resetReview = useCallback((): void => {
    reset();
    deletion.reset();
    applyFlow.reset();
  }, [applyFlow.reset, deletion.reset, reset]);
  const onSaved = useCallback((): void => {
    resetReview();
    reload();
  }, [reload, resetReview]);
  const mapping = useMappingFlow(
    actions,
    loader.plan,
    loader.reportFailure,
    onSaved,
  );
  const reviewState = reviewStateFor(
    loader.plan,
    decisions,
    deletion.confirmations,
    deletion.unconfirmed,
    actions.apply === undefined ? undefined : applyFlow.start,
  );
  return {
    onClose: applyFlow.requestClose,
    phase: flowPhase({
      applyFlow,
      decisions,
      loader,
      mapping,
      reviewState,
      retryPlan,
      select,
    }),
    summary: summaryForPlan(loader.plan),
    view: mapping.view,
  };
}
