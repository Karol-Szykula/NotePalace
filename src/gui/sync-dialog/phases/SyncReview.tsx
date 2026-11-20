import type { JSX } from "react";
import type { ConflictChoice } from "src/entities/conflict-choice";
import type { SyncReport } from "src/services/commands/sync/report";
import { hasSections, SyncBody, type SyncRows } from "../components/SyncBody";
import { SyncEmpty } from "./SyncEmpty";
import {
  emptySummary,
  SyncSummary,
  type SyncSummaryCounts,
} from "../components/SyncSummary";

export interface SyncReviewProps {
  readonly onConflictChoice?:
    ((noteId: number, choice: ConflictChoice) => void) | undefined;
  readonly onMapFields?: (() => void) | undefined;
  readonly report: SyncReport;
  readonly rows?: SyncRows | undefined;
  readonly summary?: SyncSummaryCounts | undefined;
}

export function SyncReview({
  onConflictChoice,
  onMapFields,
  report,
  rows,
  summary,
}: SyncReviewProps): JSX.Element {
  if (!hasSections(report)) {
    return <SyncEmpty summary={summary} />;
  }

  return (
    <>
      <SyncSummary {...(summary ?? emptySummary)} />
      <SyncBody
        onConflictChoice={onConflictChoice}
        onMapFields={onMapFields}
        report={report}
        rows={rows}
      />
    </>
  );
}
