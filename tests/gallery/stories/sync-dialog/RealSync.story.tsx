import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync-dialog/SyncDialog";
import { summaryForReport } from "src/gui/sync-dialog/components/SyncSummary";
import {
  requiredDone,
  requiredFailure,
  requiredReview,
  requiredStopped,
} from "../../fixtures/real-sync";
import type { GalleryStoryProps } from "../../stories";
import { useReviewPhase } from "./review-phase";

function stage(node: JSX.Element): JSX.Element {
  return <div className="gallery__surface gallery__dialog-window">{node}</div>;
}

export function RealPlan({ storyId }: GalleryStoryProps): JSX.Element {
  const { plan } = requiredReview(storyId);
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={useReviewPhase(plan)}
      summary={summaryForReport(plan.report)}
    />,
  );
}

export function RealDone({ storyId }: GalleryStoryProps): JSX.Element {
  const result = requiredDone(storyId);
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={{
        applied: result.appliedCount,
        data: result.applied,
        kind: "done",
      }}
    />,
  );
}

export function RealStopped({ storyId }: GalleryStoryProps): JSX.Element {
  const { result, total } = requiredStopped(storyId);
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={{
        applied: result.appliedCount,
        data: result.applied,
        kind: "stopped",
        total,
      }}
    />,
  );
}

export function RealFailed({ storyId }: GalleryStoryProps): JSX.Element {
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={{
        kind: "failed",
        onRetry: () => undefined,
        reason: requiredFailure(storyId),
      }}
    />,
  );
}
