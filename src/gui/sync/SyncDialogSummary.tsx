import { Fragment, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { plural, t } from "src/i18n";
import { syncDialogClasses } from "./classes";

export interface SyncDialogSummaryCounts {
  readonly changes: number;
  readonly conflicts: number;
  readonly deletions: number;
}

export const emptySummary: SyncDialogSummaryCounts = {
  changes: 0,
  conflicts: 0,
  deletions: 0,
};

type SummaryLabelKey =
  "syncDialog.changes" | "syncDialog.conflicts" | "syncDialog.deletions";

interface SummaryPart {
  readonly count: number;
  readonly labelKey: SummaryLabelKey;
  readonly tone?: string;
}

function summaryParts(counts: SyncDialogSummaryCounts): SummaryPart[] {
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

function NoChangesLine(): JSX.Element {
  return (
    <p className={syncDialogClasses.summary}>{t("syncDialog.noChanges")}</p>
  );
}

export function SyncDialogSummary(
  counts: SyncDialogSummaryCounts,
): JSX.Element {
  const parts = summaryParts(counts);

  if (parts.length === 0) {
    return <NoChangesLine />;
  }

  return (
    <p className={syncDialogClasses.summary}>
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
