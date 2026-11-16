import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { logger } from "src/services/logger";

interface PlanLoader {
  readonly failure: string | null;
  readonly plan: SyncPlan | null;
  readonly reportFailure: (error: unknown) => void;
  readonly retry: () => void;
  readonly scanned: number;
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function logPlanFailure(error: unknown): void {
  logger.error(
    "sync plan failed",
    error instanceof Error ? error.stack : error,
  );
}

export function usePlanLoader(
  loadPlan: (onScanned: (scanned: number) => void) => Promise<SyncPlan>,
): PlanLoader {
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [scanned, setScanned] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  const cancelPending = useCallback((): void => {
    latest.current += 1;
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const requestPlan = useCallback(async (): Promise<void> => {
    const current = ++latest.current;
    try {
      const next = await loadPlan((count) => {
        if (current !== latest.current) {
          return;
        }
        setScanned(count);
      });
      if (current !== latest.current) {
        return;
      }
      setPlan(next);
    } catch (error) {
      if (current !== latest.current) {
        return;
      }
      logPlanFailure(error);
      setFailure(describeFailure(error));
    }
  }, [loadPlan]);

  const reload = useCallback((): void => {
    setPlan(null);
    setFailure(null);
    setScanned(0);
    void requestPlan();
  }, [requestPlan]);

  useEffect(reload, [attempt, reload]);

  const retry = useCallback((): void => {
    setAttempt((current) => current + 1);
  }, []);

  const reportFailure = useCallback((error: unknown): void => {
    setFailure(describeFailure(error));
  }, []);

  return { failure, plan, reportFailure, retry, scanned };
}
