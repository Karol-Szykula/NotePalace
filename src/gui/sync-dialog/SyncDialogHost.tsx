import { useEffect } from "react";
import type { JSX } from "react";
import { SyncDialog } from "./SyncDialog";
import { useSyncDialogFlow, type SyncDialogActions } from "./useSyncDialogFlow";

export type { SyncDialogActions } from "./useSyncDialogFlow";

export interface SyncDialogHostProps {
  readonly actions: SyncDialogActions;
  readonly onClose: () => void;
  readonly onRequestCloseChange?:
    ((requestClose: (() => void) | null) => void) | undefined;
}

export function SyncDialogHost({
  actions,
  onClose,
  onRequestCloseChange,
}: SyncDialogHostProps): JSX.Element {
  const {
    onClose: guardedClose,
    phase,
    summary,
    view,
  } = useSyncDialogFlow(actions, onClose);
  useEffect(() => {
    onRequestCloseChange?.(guardedClose);
    return () => onRequestCloseChange?.(null);
  }, [guardedClose, onRequestCloseChange]);
  return (
    <SyncDialog
      onClose={guardedClose}
      phase={phase}
      summary={summary}
      view={view}
    />
  );
}
