import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync-dialog/SyncDialog";
import {
  report as controlsReport,
  rows as controlsRows,
} from "../../fixtures/sync-controls";
import {
  report as rowsReport,
  rows as rowsRows,
} from "../../fixtures/sync-rows";
import { summaryTotals } from "../../fixtures/sync-report";

export function Controls(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          kind: "review",
          onMapFields: () => undefined,
          report: controlsReport,
          rows: controlsRows,
        }}
        summary={summaryTotals(controlsReport)}
      />
    </div>
  );
}

export function Rows(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ kind: "review", report: rowsReport, rows: rowsRows }}
        summary={summaryTotals(rowsReport)}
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
      <SyncDialog
        onClose={() => undefined}
        phase={{ kind: "scanning", scanned: 128 }}
      />
    </div>
  );
}

export function Failed(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          kind: "failed",
          onRetry: () => undefined,
          reason: "Anki is not running.",
        }}
      />
    </div>
  );
}

export function Applying(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ applied: 12, kind: "applying", total: 30 }}
      />
    </div>
  );
}

export function Done(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ applied: 12, kind: "done" }}
      />
    </div>
  );
}

export function Stopped(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ applied: 12, kind: "stopped", total: 30 }}
      />
    </div>
  );
}
