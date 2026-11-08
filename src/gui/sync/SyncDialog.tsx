import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import { hasSections, SyncDialogBody, type SyncRows } from "./SyncDialogBody";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";
import {
  emptySummary,
  SyncDialogSummary,
  type SyncDialogSummaryCounts,
} from "./SyncDialogSummary";

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly report?: SyncReport | undefined;
  readonly rows?: SyncRows | undefined;
  readonly summary?: SyncDialogSummaryCounts | undefined;
}

export function SyncDialog({
  onClose,
  report,
  rows,
  summary,
}: SyncDialogProps): JSX.Element {
  const body =
    report === undefined || !hasSections(report) ? null : (
      <SyncDialogBody report={report} rows={rows} />
    );

  return (
    <div
      className={mergeClasses(
        syncDialogClasses.dialog,
        body === null ? syncDialogClasses.dialogEmpty : undefined,
      )}
    >
      <SyncDialogHeader />
      <SyncDialogSummary {...(summary ?? emptySummary)} />
      {body}
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
