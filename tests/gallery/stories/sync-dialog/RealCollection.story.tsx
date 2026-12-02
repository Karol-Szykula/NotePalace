import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync-dialog/SyncDialog";
import { summaryForReport } from "src/gui/sync-dialog/components/SyncSummary";
import { useMappingEditor } from "src/gui/sync-dialog/useMappingEditor";
import type { GalleryStoryProps } from "../../stories";
import { requiredCollection } from "../../fixtures/real-collection";
import { mappingView } from "./mapping-view";
import { useReviewPhase } from "./review-phase";

function stage(node: JSX.Element): JSX.Element {
  return <div className="gallery__surface gallery__dialog-window">{node}</div>;
}

export function RealCollection({ storyId }: GalleryStoryProps): JSX.Element {
  const { plan } = requiredCollection(storyId);
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={useReviewPhase(plan, () => undefined)}
      summary={summaryForReport(plan.report)}
    />,
  );
}

export function RealMappings({ storyId }: GalleryStoryProps): JSX.Element {
  const { mappingModels } = requiredCollection(storyId);
  const editor = useMappingEditor(() => undefined);
  return stage(
    <SyncDialog
      onClose={() => undefined}
      view={mappingView(editor, mappingModels, () => undefined)}
    />,
  );
}
