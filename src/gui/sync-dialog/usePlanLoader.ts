import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { describeError } from "src/utils";
import { logFailure } from "./log-failure";

interface PlanLoader {
  readonly failure: string | null;
  readonly plan: SyncPlan | null;
  readonly reload: () => void;
  readonly reportFailure: (error: unknown) => void;
  readonly retry: () => void;
  readonly scanned: number;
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
      logFailure("sync plan failed", error);
      setFailure(describeError(error));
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
    setFailure(describeError(error));
  }, []);

  return { failure, plan, reload, reportFailure, retry, scanned };
}
