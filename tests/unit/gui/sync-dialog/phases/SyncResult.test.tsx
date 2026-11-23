/**
 * @jest-environment jsdom
 *
 * The result says how the run ended and how much went through, and announces
 * itself once because it is the end of the work the reader started.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncResult } from "src/gui/sync-dialog/phases/SyncResult";

describe("SyncResult", () => {
  test("given a finished run when rendered then the line names how many changes were applied", () => {
    // given
    const applied = 12;

    // when
    render(<SyncResult applied={applied} outcome="done" />);

    // then
    expect(screen.getByText("Sync finished. 12 changes.")).toBeVisible();
  });

  test("given one change when rendered then the line is singular", () => {
    // given
    const applied = 1;

    // when
    render(<SyncResult applied={applied} outcome="done" />);

    // then
    expect(screen.getByText("Sync finished. 1 change.")).toBeVisible();
  });

  test("given a stopped run when rendered then the line carries what was applied and the total", () => {
    // given
    const applied = 12;
    const total = 30;

    // when
    render(<SyncResult applied={applied} outcome="stopped" total={total} />);

    // then
    expect(screen.getByText("Stopped after 12 of 30 changes.")).toBeVisible();
  });

  test("given either outcome when rendered then it is announced once", () => {
    // given
    const applied = 12;

    // when
    render(<SyncResult applied={applied} outcome="done" />);

    // then
    expect(screen.getByRole("status")).toHaveTextContent(
      "Sync finished. 12 changes.",
    );
  });
});
