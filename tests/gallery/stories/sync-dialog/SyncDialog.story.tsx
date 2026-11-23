import { useState } from "react";
import type { JSX } from "react";
import { appliedRun } from "../../fixtures/sync-applied";
import {
  type SyncDialogView,
  SyncDialog,
} from "src/gui/sync-dialog/SyncDialog";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import { summaryForReport } from "src/gui/sync-dialog/components/SyncSummary";
import { useMappingEditor } from "src/gui/sync-dialog/useMappingEditor";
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
  const [isMapping, setIsMapping] = useState(false);
  const editor = useMappingEditor(() => setIsMapping(false));
  const view: SyncDialogView = isMapping
    ? {
        isDirty: editor.isDirty,
        isSaving: false,
        kind: "mapping",
        mappings: editor.mappings,
        models: mappingModels,
        onCancel: editor.onCancel,
        onDismissSaveFailure: () => undefined,
        onMappingsChange: editor.onMappingsChange,
        onSave: () => setIsMapping(false),
        saveFailure: null,
      }
    : { kind: "run" };

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          kind: "review",
          onMapFields: () => setIsMapping(true),
          report: controlsReport,
          rows: controlsRows,
        }}
        summary={summaryForReport(controlsReport)}
        view={view}
      />
    </div>
  );
}

export function Mapping(): JSX.Element {
  const editor = useMappingEditor(() => undefined);

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        view={{
          isDirty: editor.isDirty,
          isSaving: false,
          kind: "mapping",
          mappings: editor.mappings,
          models: mappingModels,
          onCancel: editor.onCancel,
          onDismissSaveFailure: () => undefined,
          onMappingsChange: editor.onMappingsChange,
          onSave: () => undefined,
          saveFailure: null,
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
        summary={summaryForReport(rowsReport)}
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
        phase={{
          applied: 12,
          current: "The capital of France",
          kind: "applying",
          onStop: () => undefined,
          total: 30,
        }}
      />
    </div>
  );
}

export function Done(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ applied: 8, data: appliedRun, kind: "done" }}
      />
    </div>
  );
}

export function Stopped(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{ applied: 8, data: appliedRun, kind: "stopped", total: 30 }}
      />
    </div>
  );
}

export function Flow(): JSX.Element {
  const [isMapping, setIsMapping] = useState(false);
  const editor = useMappingEditor(() => setIsMapping(false));
  const view: SyncDialogView = isMapping
    ? {
        isDirty: editor.isDirty,
        isSaving: false,
        kind: "mapping",
        mappings: editor.mappings,
        models: flowModels,
        onCancel: editor.onCancel,
        onDismissSaveFailure: () => undefined,
        onMappingsChange: editor.onMappingsChange,
        onSave: () => setIsMapping(false),
        saveFailure: null,
      }
    : { kind: "run" };

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={{
          deletionConfirmations: [
            {
              count: 1,
              isConfirmed: false,
              kind: "delete",
              onChange: () => undefined,
            },
            {
              count: 1,
              isConfirmed: false,
              kind: "forgetAnkiGone",
              onChange: () => undefined,
            },
            {
              count: 1,
              isConfirmed: false,
              kind: "forgetVaultGone",
              onChange: () => undefined,
            },
          ],
          isApplyDisabled: true,
          kind: "review",
          missingDecisions: 4,
          onApply: () => undefined,
          onMapFields: () => setIsMapping(true),
          report: flowReport,
          rows: flowRows,
        }}
        summary={summaryForReport(flowReport)}
        view={view}
      />
    </div>
  );
}
