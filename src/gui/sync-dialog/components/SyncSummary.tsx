import { Fragment, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { plural, t } from "src/i18n";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "../classes";

export interface SyncSummaryCounts {
  readonly changes: number;
  readonly conflicts: number;
  readonly deletions: number;
}

export interface SyncSummaryProps extends SyncSummaryCounts {
  readonly className?: string | undefined;
}

export const emptySummary: SyncSummaryCounts = {
  changes: 0,
  conflicts: 0,
  deletions: 0,
};

export function summaryForReport(report: SyncReport): SyncSummaryCounts {
  let conflicts = 0;
  let created = 0;
  let exported = 0;
  let pushed = 0;
  for (const deck of report.decks) {
    conflicts += deck.conflicts;
    created += deck.created;
    exported += deck.exported;
    pushed += deck.pushed;
  }
  return {
    changes: created + exported + pushed,
    conflicts,
    deletions: report.purgedRecords,
  };
}

type SummaryLabelKey =
  "syncDialog.changes" | "syncDialog.conflicts" | "syncDialog.deletions";

interface SummaryPart {
  readonly count: number;
  readonly labelKey: SummaryLabelKey;
  readonly tone?: string;
}

function summaryParts(counts: SyncSummaryCounts): SummaryPart[] {
  const parts: SummaryPart[] = [
    { count: counts.changes, labelKey: "syncDialog.changes" },
    {
      count: counts.conflicts,
      labelKey: "syncDialog.conflicts",
      tone: syncDialogClasses.summaryWarning,
    },
    {
      count: counts.deletions,
      labelKey: "syncDialog.deletions",
      tone: syncDialogClasses.summaryDanger,
    },
  ];
  return parts.filter((part) => part.count > 0);
}

function NoChangesLine({
  className,
}: {
  readonly className?: string | undefined;
}): JSX.Element {
  return (
    <p className={mergeClasses(syncDialogClasses.summary, className)}>
      {t("syncDialog.noChanges")}
    </p>
  );
}

export function SyncSummary({
  className,
  ...counts
}: SyncSummaryProps): JSX.Element {
  const parts = summaryParts(counts);

  if (parts.length === 0) {
    return <NoChangesLine className={className} />;
  }

  return (
    <p className={mergeClasses(syncDialogClasses.summary, className)}>
      {parts.map((part, index) => (
        <Fragment key={part.labelKey}>
          {index === 0 ? null : (
            <span
              aria-hidden="true"
              className={syncDialogClasses.summarySeparator}
            >
              ·
            </span>
          )}
          <span className={mergeClasses(part.tone)}>
            {plural(part.labelKey, part.count)}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
