import type { JSX } from "react";
import { SyncDialog } from "./SyncDialog";
import { useSyncDialogFlow, type SyncDialogActions } from "./useSyncDialogFlow";

export type { SyncDialogActions } from "./useSyncDialogFlow";

export interface SyncDialogHostProps {
  readonly actions: SyncDialogActions;
  readonly onClose: () => void;
}

export function SyncDialogHost({
  actions,
  onClose,
}: SyncDialogHostProps): JSX.Element {
  const { phase, summary, view } = useSyncDialogFlow(actions);
  return (
    <SyncDialog onClose={onClose} phase={phase} summary={summary} view={view} />
  );
}
