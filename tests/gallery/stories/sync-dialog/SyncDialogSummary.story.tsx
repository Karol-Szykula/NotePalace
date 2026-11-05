import type { JSX } from "react";
import { SyncDialogSummary } from "src/gui/sync/SyncDialogSummary";
import { maximalSyncReport, summaryTotals } from "../../fixtures/sync-report";

export function Full(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncDialogSummary {...summaryTotals(maximalSyncReport)} />
    </div>
  );
}
