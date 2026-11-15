import type { JSX } from "react";
import {
  summaryForReport,
  SyncSummary,
} from "src/gui/sync-dialog/components/SyncSummary";
import { maximalSyncReport } from "../../fixtures/sync-report";

export function Full(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncSummary {...summaryForReport(maximalSyncReport)} />
    </div>
  );
}
