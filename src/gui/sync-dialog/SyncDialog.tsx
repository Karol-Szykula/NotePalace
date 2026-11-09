import type { JSX } from "react";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import type { SyncRows } from "./components/SyncBody";
import { SyncFooter } from "./components/SyncFooter";
import { SyncHeader } from "./components/SyncHeader";
import type { SyncSummaryCounts } from "./components/SyncSummary";
import { SyncApplying } from "./phases/SyncApplying";
import { SyncEmpty } from "./phases/SyncEmpty";
import { SyncFailed } from "./phases/SyncFailed";
import { SyncResult } from "./phases/SyncResult";
import { SyncReview } from "./phases/SyncReview";
import { SyncScanning } from "./phases/SyncScanning";

export type SyncDialogPhase =
  | {
      readonly kind: "applying";
      readonly applied: number;
      readonly total: number;
    }
  | { readonly kind: "done"; readonly applied: number }
  | {
      readonly kind: "failed";
      readonly onRetry: () => void;
      readonly reason: string;
    }
  | {
      readonly kind: "review";
      readonly onMapFields?: (() => void) | undefined;
      readonly report: SyncReport;
      readonly rows?: SyncRows | undefined;
    }
  | { readonly kind: "scanning"; readonly scanned: number }
  | {
      readonly kind: "stopped";
      readonly applied: number;
      readonly total: number;
    };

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
    case "applying":
      return <SyncApplying applied={phase.applied} total={phase.total} />;
    case "done":
      return <SyncResult applied={phase.applied} outcome="done" />;
    case "failed":
      return <SyncFailed onRetry={phase.onRetry} reason={phase.reason} />;
    case "scanning":
      return <SyncScanning scanned={phase.scanned} />;
    case "review":
      return (
        <SyncReview
          onMapFields={phase.onMapFields}
          report={phase.report}
          rows={phase.rows}
          summary={summary}
        />
      );
    case "stopped":
      return (
        <SyncResult
          applied={phase.applied}
          outcome="stopped"
          total={phase.total}
        />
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
