import type { SyncDialogSummaryCounts } from "src/gui/sync/SyncDialogSummary";
import type { SyncReport } from "src/services/commands/sync/report";

export const maximalSyncReport: SyncReport = {
  decks: [
    {
      awaitingImport: 2,
      conflicts: 3,
      created: 4,
      deckName: "Default",
      missing: 5,
      pushed: 6,
      skippedImport: 1,
      skippedUnmapped: 2,
      upToDate: 7,
    },
  ],
  deleted: 2,
  duplicated: 1,
  duplicates: [{ noteId: 42, occurrences: 2, paths: ["a.md", "b.md"] }],
  enrolled: 3,
  invalid: 1,
  invalidFiles: [{ blocks: 2, path: "Broken.md" }],
  outsideRoot: 4,
  purgedRecords: 1,
};

export function summaryTotals(report: SyncReport): SyncDialogSummaryCounts {
  let conflicts = 0;
  let created = 0;
  let pushed = 0;
  for (const deck of report.decks) {
    conflicts += deck.conflicts;
    created += deck.created;
    pushed += deck.pushed;
  }
  return {
    changes: created + pushed,
    conflicts,
    deletions: report.deleted,
  };
}
