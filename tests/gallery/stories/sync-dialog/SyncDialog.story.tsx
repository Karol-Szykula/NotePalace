import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync/SyncDialog";
import { syntheticReport, syntheticRows } from "../../fixtures/sync-body";
import { summaryTotals } from "../../fixtures/sync-report";

export function Shell(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        report={syntheticReport}
        rows={syntheticRows}
        summary={summaryTotals(syntheticReport)}
      />
    </div>
  );
}

export function Empty(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog onClose={() => undefined} />
    </div>
  );
}

export function Scanning(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog onClose={() => undefined} scanning={{ scanned: 128 }} />
    </div>
  );
}
