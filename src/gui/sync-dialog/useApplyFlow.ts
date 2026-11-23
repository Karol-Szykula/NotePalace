import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import type {
  SyncApplyControl,
  SyncApplyProgress,
} from "src/services/commands/sync/apply-control";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  applyTotalFor,
  pendingDecisionCount,
} from "src/services/commands/sync/decisions";
import { describeError } from "src/utils";
import { logFailure } from "./log-failure";
import type { ApplyClose } from "./useApplyClose";
import { useApplyClose } from "./useApplyClose";
import type { SyncDialogPhase } from "./SyncDialog";

type ApplyAction = (
  plan: SyncPlan,
  decisions: ConflictDecisions,
  isDeletionConfirmed: boolean,
  control: SyncApplyControl,
) => Promise<SyncApplyResult>;

interface ApplyCallbacks {
  readonly onClose: () => void;
  readonly retryPlan: () => void;
}

type PhaseSetter = Dispatch<SetStateAction<SyncDialogPhase | null>>;
type ControllerRef = RefObject<AbortController | null>;

interface StartInput {
  readonly apply: ApplyAction | undefined;
  readonly close: ApplyClose;
  readonly controller: ControllerRef;
  readonly decisions: ConflictDecisions;
  readonly plan: SyncPlan | null;
  readonly retryApply: () => void;
  readonly setPhase: PhaseSetter;
  readonly stop: () => void;
  readonly unconfirmedDestructive: number;
}

interface ResultContext {
  readonly close: ApplyClose;
  readonly controller: ControllerRef;
  readonly currentController: AbortController;
  readonly retryApply: () => void;
  readonly setPhase: PhaseSetter;
  readonly total: number;
}

export interface ApplyFlow {
  readonly phase: SyncDialogPhase | null;
  readonly requestClose: () => void;
  readonly reset: () => void;
  readonly start: () => void;
  readonly stop: () => void;
}

function initialApplyingPhase(
  stop: () => void,
  total: number,
): SyncDialogPhase {
  return {
    applied: 0,
    current: "",
    isStopping: false,
    kind: "applying",
    onStop: stop,
    total,
  };
}

function handleApplyResult(
  result: SyncApplyResult,
  context: ResultContext,
): void {
  const { close, controller, currentController, setPhase, total } = context;
  if (controller.current !== currentController) {
    return;
  }
  controller.current = null;
  if (close.onResult()) {
    return;
  }
  setPhase(
    result.isStopped
      ? {
          applied: result.appliedCount,
          data: result.applied,
          kind: "stopped",
          total,
        }
      : { applied: result.appliedCount, data: result.applied, kind: "done" },
  );
}

function handleApplyFailure(error: unknown, context: ResultContext): void {
  const { close, controller, currentController, retryApply, setPhase } =
    context;
  if (controller.current !== currentController) {
    return;
  }
  controller.current = null;
  if (close.onResult()) {
    return;
  }
  logFailure("sync apply failed", error);
  setPhase({
    kind: "failed",
    onRetry: retryApply,
    reason: describeError(error),
    titleKey: "syncDialog.applyFailed",
  });
}

function progressHandler(
  currentController: AbortController,
  controller: ControllerRef,
  setPhase: PhaseSetter,
  stop: () => void,
): (progress: SyncApplyProgress) => void {
  return (progress) => {
    if (controller.current !== currentController) {
      return;
    }
    setPhase({
      applied: progress.applied,
      current: progress.current,
      isStopping: currentController.signal.aborted,
      kind: "applying",
      onStop: stop,
      total: progress.total,
    });
  };
}

function startApply(input: StartInput): void {
  const {
    apply,
    close,
    controller,
    decisions,
    plan,
    retryApply,
    setPhase,
    stop,
    unconfirmedDestructive,
  } = input;
  if (
    apply === undefined ||
    plan === null ||
    pendingDecisionCount(plan, decisions, unconfirmedDestructive) > 0
  ) {
    return;
  }
  const total = applyTotalFor(plan, decisions, unconfirmedDestructive === 0);
  const currentController = new AbortController();
  controller.current = currentController;
  setPhase(initialApplyingPhase(stop, total));
  const context = {
    close,
    controller,
    currentController,
    retryApply,
    setPhase,
    total,
  };
  void apply(plan, decisions, unconfirmedDestructive === 0, {
    onProgress: progressHandler(currentController, controller, setPhase, stop),
    signal: currentController.signal,
  }).then(
    (result) => handleApplyResult(result, context),
    (error: unknown) => handleApplyFailure(error, context),
  );
}

function withClose(
  phase: SyncDialogPhase | null,
  close: ApplyClose,
  onConfirmClose: () => void,
): SyncDialogPhase | null {
  if (phase?.kind !== "applying" || !close.isCloseRequested) {
    return phase;
  }
  return {
    ...phase,
    isCloseRequested: true,
    onCancelClose: close.cancel,
    onConfirmClose,
  };
}

export function useApplyFlow(
  apply: ApplyAction | undefined,
  plan: SyncPlan | null,
  decisions: ConflictDecisions,
  unconfirmedDestructive: number,
  callbacks: ApplyCallbacks,
): ApplyFlow {
  const [phase, setPhase] = useState<SyncDialogPhase | null>(null);
  const controller = useRef<AbortController | null>(null);
  const phaseRef = useRef<SyncDialogPhase | null>(null);
  const close = useApplyClose(callbacks.onClose);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const reset = useCallback((): void => {
    controller.current?.abort();
    controller.current = null;
    close.reset();
    setPhase(null);
  }, [close.reset]);
  useEffect(() => (): void => controller.current?.abort(), []);
  const stop = useCallback((): void => {
    controller.current?.abort();
    setPhase((current) =>
      current?.kind === "applying" ? { ...current, isStopping: true } : current,
    );
  }, []);
  const retryApply = useCallback((): void => {
    setPhase(null);
    callbacks.retryPlan();
  }, [callbacks.retryPlan]);
  const start = useCallback((): void => {
    startApply({
      apply,
      close,
      controller,
      decisions,
      plan,
      retryApply,
      setPhase,
      stop,
      unconfirmedDestructive,
    });
  }, [apply, close, decisions, plan, retryApply, stop, unconfirmedDestructive]);
  const confirmClose = useCallback((): void => {
    close.confirm();
    stop();
  }, [close.confirm, stop]);
  const requestClose = useCallback((): void => {
    close.request(phaseRef.current);
  }, [close.request]);
  return {
    phase: withClose(phase, close, confirmClose),
    requestClose,
    reset,
    start,
    stop,
  };
}
