import { useCallback, useState } from "react";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  applyTotalFor,
  pendingDecisionCount,
} from "src/services/commands/sync/decisions";
import type { SyncReport } from "src/services/commands/sync/report";
import { describeError } from "src/utils";
import { logFailure } from "./log-failure";
import type { SyncDialogPhase } from "./SyncDialog";

type ApplyAction = (
  plan: SyncPlan,
  decisions: ConflictDecisions,
  isDeletionConfirmed: boolean,
) => Promise<SyncReport>;

export interface ApplyFlow {
  readonly phase: SyncDialogPhase | null;
  readonly reset: () => void;
  readonly start: () => void;
}

export function useApplyFlow(
  apply: ApplyAction | undefined,
  plan: SyncPlan | null,
  decisions: ConflictDecisions,
  unconfirmedDestructive: number,
  retryPlan: () => void,
): ApplyFlow {
  const [phase, setPhase] = useState<SyncDialogPhase | null>(null);
  const reset = useCallback((): void => {
    setPhase(null);
  }, []);
  const retryApply = useCallback((): void => {
    setPhase(null);
    retryPlan();
  }, [retryPlan]);
  const start = useCallback((): void => {
    if (
      apply === undefined ||
      plan === null ||
      pendingDecisionCount(plan, decisions, unconfirmedDestructive) > 0
    ) {
      return;
    }
    const isDeletionConfirmed = unconfirmedDestructive === 0;
    const total = applyTotalFor(plan, decisions, isDeletionConfirmed);
    setPhase({ applied: 0, kind: "applying", total });
    void apply(plan, decisions, isDeletionConfirmed).then(
      () => {
        setPhase({ applied: total, kind: "done" });
      },
      (error: unknown) => {
        logFailure("sync apply failed", error);
        setPhase({
          kind: "failed",
          onRetry: retryApply,
          reason: describeError(error),
          titleKey: "syncDialog.applyFailed",
        });
      },
    );
  }, [apply, decisions, plan, retryApply, unconfirmedDestructive]);
  return { phase, reset, start };
}
