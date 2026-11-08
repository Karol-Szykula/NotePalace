import type { JSX } from "react";
import { syncDialogClasses } from "../classes";
import {
  emptySummary,
  SyncSummary,
  type SyncSummaryCounts,
} from "../components/SyncSummary";

export interface SyncEmptyProps {
  readonly summary?: SyncSummaryCounts | undefined;
}

export function SyncEmpty({ summary }: SyncEmptyProps): JSX.Element {
  return (
    <SyncSummary
      {...(summary ?? emptySummary)}
      className={syncDialogClasses.summaryEmpty}
    />
  );
}
