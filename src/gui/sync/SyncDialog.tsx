import type { JSX } from "react";
import { syncDialogClasses } from "./classes";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";
import {
  emptySummary,
  SyncDialogSummary,
  type SyncDialogSummaryCounts,
} from "./SyncDialogSummary";

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly summary?: SyncDialogSummaryCounts;
}

export function SyncDialog({ onClose, summary }: SyncDialogProps): JSX.Element {
  return (
    <div className={syncDialogClasses.dialog}>
      <SyncDialogHeader />
      <SyncDialogSummary {...(summary ?? emptySummary)} />
      <div className={syncDialogClasses.body} />
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
