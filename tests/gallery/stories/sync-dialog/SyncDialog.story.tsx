import { useState } from "react";
import type { JSX } from "react";
import {
  type SyncDialogView,
  SyncDialog,
} from "src/gui/sync-dialog/SyncDialog";
import { summaryForReport } from "src/gui/sync-dialog/components/SyncSummary";
import { useMappingEditor } from "src/gui/sync-dialog/useMappingEditor";
import { requiredReview } from "../../fixtures/real-sync";
import type { GalleryStoryProps } from "../../stories";
import { mappingView } from "./mapping-view";
import { useReviewPhase } from "./review-phase";

export function Mapping({ storyId }: GalleryStoryProps): JSX.Element {
  const editor = useMappingEditor(() => undefined);

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        view={mappingView(
          editor,
          requiredReview(storyId).mappingModels,
          () => undefined,
        )}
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

export function Flow({ storyId }: GalleryStoryProps): JSX.Element {
  const { mappingModels, plan } = requiredReview(storyId);
  const [isMapping, setIsMapping] = useState(false);
  const editor = useMappingEditor(() => setIsMapping(false));
  const view: SyncDialogView = isMapping
    ? mappingView(editor, mappingModels, () => setIsMapping(false))
    : { kind: "run" };

  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog
        onClose={() => undefined}
        phase={useReviewPhase(plan, () => setIsMapping(true))}
        summary={summaryForReport(plan.report)}
        view={view}
      />
    </div>
  );
}
