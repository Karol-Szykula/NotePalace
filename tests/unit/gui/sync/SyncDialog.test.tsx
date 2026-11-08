/**
 * @jest-environment jsdom
 *
 * The dialog puts the body in its middle only when the report has something to
 * show, and says so in its own class when it does not.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncDialog } from "src/gui/sync/SyncDialog";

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
      missing: 0,
      pushed: 0,
      skippedImport: 0,
      skippedUnmapped: 0,
      upToDate: 0,
    },
  ],
};

const onClose = (): void => undefined;

describe("SyncDialog", () => {
  test("given no report when rendered then the body is absent and the dialog is empty", () => {
    // given
    const dialogProps = { onClose };

    // when
    const { container } = render(<SyncDialog {...dialogProps} />);

    // then
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });

  test("given scanning when rendered then the line replaces the summary and the body", () => {
    // given
    const scanning = { scanned: 12 };

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} scanning={scanning} />,
    );

    // then
    expect(screen.getByText("Scanning… 12 notes")).toBeVisible();
    expect(
      container.querySelector(".notepalace-sync-dialog__summary"),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });

  test("given scanning and a report when rendered then scanning wins", () => {
    // given
    const scanning = { scanned: 3 };

    // when
    render(
      <SyncDialog
        onClose={onClose}
        report={reportWithConflicts}
        scanning={scanning}
      />,
    );

    // then
    expect(screen.getByText("Scanning… 3 notes")).toBeVisible();
    expect(screen.queryByText("Conflicts")).not.toBeInTheDocument();
  });

  test("given a report with a section when rendered then the body renders it", () => {
    // given
    const report = reportWithConflicts;

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} report={report} />,
    );

    // then
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).toBeInTheDocument();
    expect(screen.getByText("Conflicts")).toBeVisible();
    expect(container.firstElementChild).not.toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });
});
