import type { JSX } from "react";
import { SyncSummary } from "src/gui/sync-dialog/components/SyncSummary";
import { maximalSyncReport, summaryTotals } from "../../fixtures/sync-report";

export function Full(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncSummary {...summaryTotals(maximalSyncReport)} />
    </div>
  );
}
