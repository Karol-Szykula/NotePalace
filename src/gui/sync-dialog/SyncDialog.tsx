import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import { hasSections, SyncBody, type SyncRows } from "./SyncBody";
import { SyncFailed } from "./SyncFailed";
import { SyncFooter } from "./SyncFooter";
import { SyncHeader } from "./SyncHeader";
import { SyncScanning } from "./SyncScanning";
import {
  emptySummary,
  SyncSummary,
  type SyncSummaryCounts,
} from "./SyncSummary";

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
    case undefined:
      return <SyncSummary {...(summary ?? emptySummary)} />;
  }
}

function bodyFor(phase: SyncDialogPhase | undefined): JSX.Element | null {
  if (phase?.kind !== "review" || !hasSections(phase.report)) {
    return null;
  }
  return <SyncBody report={phase.report} rows={phase.rows} />;
}

function hasBodyArea(phase: SyncDialogPhase | undefined): boolean {
  return phase?.kind !== "scanning" && phase?.kind !== "failed";
}

export function SyncDialog({
  onClose,
  phase,
  summary,
}: SyncDialogProps): JSX.Element {
  const body = bodyFor(phase);
  const isEmpty = body === null && hasBodyArea(phase);

  return (
    <div
      className={mergeClasses(
        syncDialogClasses.dialog,
        isEmpty ? syncDialogClasses.dialogEmpty : undefined,
      )}
    >
      <SyncHeader />
      {phaseContent(phase, summary)}
      {body}
      <SyncFooter onClose={onClose} />
    </div>
  );
}
