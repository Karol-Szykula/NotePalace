import type { JSX } from "react";
import {
  summaryForReport,
  SyncSummary,
} from "src/gui/sync-dialog/components/SyncSummary";
import type { GalleryStoryProps } from "../../stories";
import { requiredReview } from "../../fixtures/real-sync";

export function Full({ storyId }: GalleryStoryProps): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncSummary {...summaryForReport(requiredReview(storyId).plan.report)} />
    </div>
  );
}
