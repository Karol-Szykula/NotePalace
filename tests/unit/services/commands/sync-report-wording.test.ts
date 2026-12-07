/**
 * The text report names the Anki-only category the same way the review does:
 * "only in Anki", not the old "awaiting import".
 */
import type { SyncReport } from "src/services/commands/sync/report";
import {
  emptyDeckReport,
  formatSyncReport,
} from "src/services/commands/sync/report";

test("given notes only in Anki when formatted then the line uses the review wording", () => {
  // given
  const report: SyncReport = {
    decks: [{ ...emptyDeckReport("Languages"), awaitingImport: 3 }],
    deleted: 0,
    duplicated: 0,
    duplicates: [],
    enrolled: 0,
    invalid: 0,
    invalidFiles: [],
    outsideRoot: 0,
    purgedRecords: 0,
  };

  // when
  const text = formatSyncReport(report);

  // then
  expect(text).toContain("3 only in Anki");
  expect(text).not.toContain("awaiting import");
});
