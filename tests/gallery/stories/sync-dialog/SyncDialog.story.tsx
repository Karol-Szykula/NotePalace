import { useState } from "react";
import type { JSX } from "react";
import type { FieldMapping } from "src/entities/field-mapping";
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
  {
    count: 1,
    fields: ["Image", "Occlusion"],
    id: "image-occlusion",
    modelName: "Image occlusion",
    sampleValues: { Image: "diagram.png", Occlusion: "1" },
  },
  {
    count: 2,
    fields: ["Word", "Meaning"],
    id: "vocabulary",
    modelName: "Vocabulary notes",
    sampleValues: { Meaning: "a unit of language", Word: "word" },
  },
  {
    count: 1,
    fields: ["Kanji", "Reading"],
    id: "kanji",
    modelName: "Kanji",
    sampleValues: { Kanji: "日本", Reading: "にほん" },
  },
];

export function Controls(): JSX.Element {
  const [view, setView] = useState<SyncDialogView>({ kind: "run" });
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>({});

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => setView({ kind: "run" })}
        phase={{
          kind: "review",
          onMapFields: () =>
            setView({
              kind: "mapping",
              mappings,
              models: mappingModels,
              onMappingsChange: setMappings,
            }),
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
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>({});

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        view={{
          kind: "mapping",
          mappings,
          models: mappingModels,
          onMappingsChange: setMappings,
        }}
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
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>({});

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          kind: "review",
          onMapFields: () =>
            setView({
              kind: "mapping",
              mappings,
              models: flowModels,
              onMappingsChange: setMappings,
            }),
          report: flowReport,
          rows: flowRows,
        }}
        summary={summaryTotals(flowReport)}
        view={view}
      />
    </div>
  );
}
