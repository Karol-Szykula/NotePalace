/**
 * @jest-environment jsdom
 *
 * The review phase shows the counts and the sections, and falls back to the
 * empty summary when the report has nothing to list.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncReview } from "src/gui/sync-dialog/phases/SyncReview";

const emptyReport: SyncReport = {
  decks: [],
  deleted: 0,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

const reportWithConflicts: SyncReport = {
  ...emptyReport,
  decks: [
    {
      awaitingImport: 0,
      conflicts: 2,
      created: 0,
      deckName: "Default",
      exported: 0,
      missing: 0,
      pushed: 0,
      skippedImport: 0,
      skippedUnmapped: 0,
      upToDate: 0,
    },
  ],
};

describe("SyncReview", () => {
  test("given a report with sections when rendered then it shows the counts and the body", () => {
    // given
    const report = reportWithConflicts;
    const summary = { changes: 0, conflicts: 2, deletions: 0 };

    // when
    render(<SyncReview report={report} summary={summary} />);

    // then
    expect(screen.getByText("2 conflicts")).toBeVisible();
    expect(screen.getByText("Conflicts")).toBeVisible();
    expect(screen.getByText("Conflicts").closest("details")).toHaveAttribute(
      "open",
    );
  });

  test("given a report without sections when rendered then it shows the empty summary", () => {
    // given
    const report = emptyReport;

    // when
    render(<SyncReview report={report} />);

    // then
    expect(screen.getByText("No changes")).toBeVisible();
    expect(
      screen.getByText("No changes").closest(".notepalace-sync-dialog__body"),
    ).toBeNull();
  });
});
