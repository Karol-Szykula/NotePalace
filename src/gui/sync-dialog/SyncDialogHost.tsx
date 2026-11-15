import { useCallback, useEffect, useRef, useState } from "react";
import type { JSX } from "react";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { logger } from "src/services/logger";
import { summaryForReport } from "./components/SyncSummary";
import { SyncDialog, type SyncDialogPhase } from "./SyncDialog";

export interface SyncDialogActions {
  readonly plan: () => Promise<SyncPlan>;
}

export interface SyncDialogHostProps {
  readonly actions: SyncDialogActions;
  readonly onClose: () => void;
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function phaseFor(
  plan: SyncPlan | null,
  failure: string | null,
  onRetry: () => void,
): SyncDialogPhase {
  if (failure !== null) {
    return { kind: "failed", onRetry, reason: failure };
  }
  if (plan !== null) {
    return { kind: "review", report: plan.report };
  }
  return { kind: "scanning", scanned: 0 };
}

export function SyncDialogHost({
  actions,
  onClose,
}: SyncDialogHostProps): JSX.Element {
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  const cancelPending = useCallback((): void => {
    request.current += 1;
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const loadPlan = useCallback((): void => {
    const current = ++request.current;
    setPlan(null);
    setFailure(null);
    const run = async (): Promise<void> => {
      try {
        const next = await actions.plan();
        if (current === request.current) {
          setPlan(next);
        }
      } catch (error) {
        if (current === request.current) {
          logger.error(
            "sync plan failed",
            error instanceof Error ? error.stack : error,
          );
          setFailure(describeFailure(error));
        }
      }
    };
    void run();
  }, [actions]);

  useEffect(loadPlan, [attempt, loadPlan]);

  const retry = useCallback((): void => {
    setAttempt((current) => current + 1);
  }, []);

  const phase = phaseFor(plan, failure, retry);
  const summary = plan === null ? undefined : summaryForReport(plan.report);

  return <SyncDialog onClose={onClose} phase={phase} summary={summary} />;
}
