import type { JSX } from "react";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import type { SyncRows } from "./components/SyncBody";
import { SyncEmpty } from "./phases/SyncEmpty";
import { SyncFailed } from "./phases/SyncFailed";
import { SyncFooter } from "./components/SyncFooter";
import { SyncHeader } from "./components/SyncHeader";
import { SyncReview } from "./phases/SyncReview";
import { SyncScanning } from "./phases/SyncScanning";
import type { SyncSummaryCounts } from "./components/SyncSummary";

export type SyncDialogPhase =
  | {
      readonly kind: "failed";
      readonly onRetry: () => void;
      readonly reason: string;
    }
  | {
      readonly kind: "review";
      readonly report: SyncReport;
      readonly rows?: SyncRows | undefined;
    }
  | { readonly kind: "scanning"; readonly scanned: number };

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly phase?: SyncDialogPhase | undefined;
  readonly summary?: SyncSummaryCounts | undefined;
}

function phaseContent(
  phase: SyncDialogPhase | undefined,
  summary: SyncSummaryCounts | undefined,
): JSX.Element {
  switch (phase?.kind) {
    case "failed":
      return <SyncFailed onRetry={phase.onRetry} reason={phase.reason} />;
    case "scanning":
      return <SyncScanning scanned={phase.scanned} />;
    case "review":
      return (
        <SyncReview report={phase.report} rows={phase.rows} summary={summary} />
      );
    case undefined:
      return <SyncEmpty summary={summary} />;
  }
}

export function SyncDialog({
  onClose,
  phase,
  summary,
}: SyncDialogProps): JSX.Element {
  return (
    <div className={syncDialogClasses.dialog}>
      <SyncHeader />
      {phaseContent(phase, summary)}
      <SyncFooter onClose={onClose} />
    </div>
  );
}
