import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import { hasSections, SyncDialogBody, type SyncRows } from "./SyncDialogBody";
import { SyncDialogFailed } from "./SyncDialogFailed";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";
import { SyncDialogScanning } from "./SyncDialogScanning";
import {
  emptySummary,
  SyncDialogSummary,
  type SyncDialogSummaryCounts,
} from "./SyncDialogSummary";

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
  readonly summary?: SyncDialogSummaryCounts | undefined;
}

function phaseContent(
  phase: SyncDialogPhase | undefined,
  summary: SyncDialogSummaryCounts | undefined,
): JSX.Element {
  switch (phase?.kind) {
    case "failed":
      return <SyncDialogFailed onRetry={phase.onRetry} reason={phase.reason} />;
    case "scanning":
      return <SyncDialogScanning scanned={phase.scanned} />;
    case "review":
    case undefined:
      return <SyncDialogSummary {...(summary ?? emptySummary)} />;
  }
}

function bodyFor(phase: SyncDialogPhase | undefined): JSX.Element | null {
  if (phase?.kind !== "review" || !hasSections(phase.report)) {
    return null;
  }
  return <SyncDialogBody report={phase.report} rows={phase.rows} />;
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
      <SyncDialogHeader />
      {phaseContent(phase, summary)}
      {body}
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
