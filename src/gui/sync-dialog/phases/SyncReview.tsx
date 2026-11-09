import type { JSX } from "react";
import type { SyncReport } from "src/services/commands/sync/report";
import { hasSections, SyncBody, type SyncRows } from "../components/SyncBody";
import { SyncEmpty } from "./SyncEmpty";
import {
  emptySummary,
  SyncSummary,
  type SyncSummaryCounts,
} from "../components/SyncSummary";

export interface SyncReviewProps {
  readonly onMapFields?: (() => void) | undefined;
  readonly report: SyncReport;
  readonly rows?: SyncRows | undefined;
  readonly summary?: SyncSummaryCounts | undefined;
}

export function SyncReview({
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
      <SyncBody onMapFields={onMapFields} report={report} rows={rows} />
    </>
  );
}
