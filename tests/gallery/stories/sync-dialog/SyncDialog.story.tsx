import { useState } from "react";
import type { JSX } from "react";
import {
  type SyncDialogView,
  SyncDialog,
} from "src/gui/sync-dialog/SyncDialog";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import {
  report as controlsReport,
  rows as controlsRows,
} from "../../fixtures/sync-controls";
import {
  report as rowsReport,
  rows as rowsRows,
} from "../../fixtures/sync-rows";
import {
  models as flowModels,
  report as flowReport,
  rows as flowRows,
} from "../../fixtures/sync-flow";
import { summaryTotals } from "../../fixtures/sync-report";

const mappingModels: readonly SyncMappingModel[] = [
  { count: 1, id: "basic-reversed", name: "Basic (and reversed card)" },
  { count: 2, id: "cloze", name: "Cloze" },
  { count: 1, id: "image-occlusion", name: "Image occlusion" },
];

export function Controls(): JSX.Element {
  const [view, setView] = useState<SyncDialogView>({ kind: "run" });

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => setView({ kind: "run" })}
        phase={{
          kind: "review",
          onMapFields: () =>
            setView({ kind: "mapping", models: mappingModels }),
          report: controlsReport,
          rows: controlsRows,
        }}
        summary={summaryTotals(controlsReport)}
        view={view}
      />
    </div>
  );
}

export function Mapping(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        view={{ kind: "mapping", models: mappingModels }}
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

export function Flow(): JSX.Element {
  const [view, setView] = useState<SyncDialogView>({ kind: "run" });

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          kind: "review",
          onMapFields: () => setView({ kind: "mapping", models: flowModels }),
          report: flowReport,
          rows: flowRows,
        }}
        summary={summaryTotals(flowReport)}
        view={view}
      />
    </div>
  );
}
