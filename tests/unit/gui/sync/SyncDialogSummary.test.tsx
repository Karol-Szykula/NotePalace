/**
 * @jest-environment jsdom
 *
 * The summary line names what a run would do: the counts that matter, pluralised,
 * with the empty parts left out and the separators kept out of the accessible
 * text.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncDialogSummary } from "src/gui/sync/SyncDialogSummary";

const noCounts = { changes: 0, conflicts: 0, deletions: 0 };

describe("SyncDialogSummary", () => {
  test("given a single change when rendered then it is named in the singular", () => {
    // given
    const counts = { ...noCounts, changes: 1 };

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    expect(screen.getByText("1 change")).toBeInTheDocument();
  });

  test("given several changes when rendered then it is named in the plural", () => {
    // given
    const counts = { ...noCounts, changes: 12 };

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    expect(screen.getByText("12 changes")).toBeInTheDocument();
  });

  test("given nothing to do when rendered then it says so", () => {
    // given
    const counts = noCounts;

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    expect(screen.getByText("No changes")).toBeInTheDocument();
  });

  test("given no conflicts when rendered then the line leaves them out", () => {
    // given
    const counts = { ...noCounts, changes: 2 };

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    expect(screen.queryByText(/conflict/)).not.toBeInTheDocument();
  });

  test("given counts when rendered then the separators are invisible to assistive technology", () => {
    // given
    const counts = { changes: 12, conflicts: 3, deletions: 2 };

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    for (const separator of screen.getAllByText("·")) {
      expect(separator).toHaveAttribute("aria-hidden", "true");
    }
  });

  test("given conflicts when rendered then only their count carries the warning", () => {
    // given
    const counts = { ...noCounts, conflicts: 3 };

    // when
    render(<SyncDialogSummary {...counts} />);

    // then
    expect(screen.getByText("3 conflicts")).toHaveClass(
      "notepalace-sync-dialog__summary-warning",
    );
    expect(screen.queryByText(/change/)).not.toBeInTheDocument();
  });
});
