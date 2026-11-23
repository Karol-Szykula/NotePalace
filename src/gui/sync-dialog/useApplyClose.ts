import { useCallback, useRef, useState } from "react";
import type { SyncDialogPhase } from "./SyncDialog";

interface CloseRequest {
  isClosing: boolean;
  isOpen: boolean;
}

export interface ApplyClose {
  readonly cancel: () => void;
  readonly confirm: () => void;
  readonly isCloseRequested: boolean;
  readonly onResult: () => boolean;
  readonly request: (phase: SyncDialogPhase | null) => void;
  readonly reset: () => void;
}

export function useApplyClose(onClose: () => void): ApplyClose {
  const request = useRef<CloseRequest>({ isClosing: false, isOpen: false });
  const [isCloseRequested, setCloseRequested] = useState(false);
  const reset = useCallback((): void => {
    request.current = { isClosing: false, isOpen: false };
    setCloseRequested(false);
  }, []);
  const cancel = useCallback((): void => {
    request.current.isOpen = false;
    setCloseRequested(false);
  }, []);
  const confirm = useCallback((): void => {
    request.current.isClosing = true;
    request.current.isOpen = true;
  }, []);
  const onResult = useCallback((): boolean => {
    const isClosing = request.current.isClosing;
    request.current.isOpen = false;
    if (isClosing) {
      onClose();
    } else {
      setCloseRequested(false);
    }
    return isClosing;
  }, [onClose]);
  const requestClose = useCallback(
    (phase: SyncDialogPhase | null): void => {
      if (phase?.kind === "applying") {
        request.current.isOpen = true;
        setCloseRequested(true);
      } else {
        onClose();
      }
    },
    [onClose],
  );
  return {
    cancel,
    confirm,
    isCloseRequested,
    onResult,
    request: requestClose,
    reset,
  };
}
