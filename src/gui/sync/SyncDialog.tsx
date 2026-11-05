import type { JSX, ReactNode } from "react";
import { syncDialogClasses } from "./classes";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";
import { SyncDialogSections } from "./SyncDialogSections";
import {
  emptySummary,
  SyncDialogSummary,
  type SyncDialogSummaryCounts,
} from "./SyncDialogSummary";

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly sections?: ReactNode;
  readonly summary?: SyncDialogSummaryCounts;
}

export function SyncDialog({
  onClose,
  sections,
  summary,
}: SyncDialogProps): JSX.Element {
  return (
    <div className={syncDialogClasses.dialog}>
      <SyncDialogHeader />
      <SyncDialogSummary {...(summary ?? emptySummary)} />
      <SyncDialogSections>{sections}</SyncDialogSections>
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
