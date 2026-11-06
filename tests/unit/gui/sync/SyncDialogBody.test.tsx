/**
 * @jest-environment jsdom
 *
 * The body lists the categories the report has something for, in one order,
 * with each section open when it needs a decision.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen, within } from "@testing-library/react";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncDialogBody } from "src/gui/sync/SyncDialogBody";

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

const quietDeck = {
  awaitingImport: 0,
  conflicts: 0,
  created: 0,
  deckName: "Default",
  missing: 0,
  pushed: 0,
  skippedImport: 0,
  skippedUnmapped: 0,
  upToDate: 7,
};

describe("SyncDialogBody", () => {
  test("given only conflicts and deletions when rendered then both sections are shown open", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, conflicts: 3, upToDate: 0 }],
      deleted: 2,
    };

    // when
    render(<SyncDialogBody report={report} />);

    // then
    const sections = screen.getAllByRole("group");
    expect(sections).toHaveLength(2);
    expect(screen.getByText("Conflicts").closest("details")).toHaveAttribute(
      "open",
    );
    expect(screen.getByText("Deletions").closest("details")).toHaveAttribute(
      "open",
    );
  });

  test("given every counter zero when rendered then no section is shown", () => {
    // given
    const report = emptyReport;

    // when
    render(<SyncDialogBody report={report} />);

    // then
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  test("given a quiet category when rendered then its section is folded", () => {
    // given
    const report: SyncReport = { ...emptyReport, decks: [quietDeck] };

    // when
    render(<SyncDialogBody report={report} />);

    // then
    expect(
      screen.getByText("Up to date").closest("details"),
    ).not.toHaveAttribute("open");
  });

  test("given a report when rendered then each section carries its count", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, conflicts: 3, upToDate: 0 }],
      deleted: 2,
    };

    // when
    render(<SyncDialogBody report={report} />);

    // then
    const conflicts = screen.getByText("Conflicts").closest("details");
    const deletions = screen.getByText("Deletions").closest("details");
    expect(conflicts).not.toBeNull();
    expect(deletions).not.toBeNull();
    if (conflicts === null || deletions === null) {
      throw new Error("sections missing");
    }
    expect(within(conflicts).getByText("3")).toBeVisible();
    expect(within(deletions).getByText("2")).toBeVisible();
  });

  test("given rows for a category when rendered then its section shows them", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, conflicts: 1, upToDate: 0 }],
    };
    const rows = { conflicts: <p>sample row</p> };

    // when
    render(<SyncDialogBody report={report} rows={rows} />);

    // then
    expect(screen.getByText("sample row")).toBeVisible();
  });

  test("given rows for a category with a zero counter when rendered then nothing is shown", () => {
    // given
    const rows = { conflicts: <p>sample row</p> };

    // when
    render(<SyncDialogBody report={emptyReport} rows={rows} />);

    // then
    expect(screen.queryByText("sample row")).not.toBeInTheDocument();
  });

  test("given the maximal report when rendered then the categories without a counter are absent", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, awaitingImport: 1 }],
    };

    // when
    render(<SyncDialogBody report={report} />);

    // then
    expect(screen.queryByText("Updates pulled")).not.toBeInTheDocument();
    expect(screen.queryByText("Deck moves")).not.toBeInTheDocument();
  });
});
