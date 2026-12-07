import type { JSX } from "react";
import type { ConflictChoice } from "src/entities/conflict-choice";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncBody, type SyncRows } from "../components/SyncBody";
import { hasSections } from "../components/categories";
import type { DeletionConfirmation } from "../components/SyncDeletionConfirmation";
import { SyncEmpty } from "./SyncEmpty";
import {
  emptySummary,
  SyncSummary,
  type SyncSummaryCounts,
} from "../components/SyncSummary";

export interface SyncReviewProps {
  readonly deletionConfirmations?: readonly DeletionConfirmation[] | undefined;
  readonly onConflictChoice?:
    ((noteId: number, choice: ConflictChoice) => void) | undefined;
  readonly onMapFields?: (() => void) | undefined;
  readonly report: SyncReport;
  readonly rows?: SyncRows | undefined;
  readonly summary?: SyncSummaryCounts | undefined;
}

export function SyncReview({
  deletionConfirmations,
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
        deletionConfirmations={deletionConfirmations}
        onConflictChoice={onConflictChoice}
        onMapFields={onMapFields}
        report={report}
        rows={rows}
      />
    </>
  );
}
