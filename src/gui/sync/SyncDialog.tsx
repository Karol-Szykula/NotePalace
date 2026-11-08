import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import { hasSections, SyncDialogBody, type SyncRows } from "./SyncDialogBody";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";
import {
  SyncDialogScanning,
  type SyncDialogScanningProps,
} from "./SyncDialogScanning";
import {
  emptySummary,
  SyncDialogSummary,
  type SyncDialogSummaryCounts,
} from "./SyncDialogSummary";

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly report?: SyncReport | undefined;
  readonly rows?: SyncRows | undefined;
  readonly scanning?: SyncDialogScanningProps | undefined;
  readonly summary?: SyncDialogSummaryCounts | undefined;
}

export function SyncDialog({
  onClose,
  report,
  rows,
  scanning,
  summary,
}: SyncDialogProps): JSX.Element {
  const body =
    scanning !== undefined ||
    report === undefined ||
    !hasSections(report) ? null : (
      <SyncDialogBody report={report} rows={rows} />
    );
  const isEmpty = body === null && scanning === undefined;

  return (
    <div
      className={mergeClasses(
        syncDialogClasses.dialog,
        isEmpty ? syncDialogClasses.dialogEmpty : undefined,
      )}
    >
      <SyncDialogHeader />
      {scanning === undefined ? (
        <SyncDialogSummary {...(summary ?? emptySummary)} />
      ) : (
        <SyncDialogScanning scanned={scanning.scanned} />
      )}
      {body}
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
