/**
 * @jest-environment jsdom
 *
 * The applying phase counts the steps out loud on screen and leaves the
 * announcement to whoever looks, because the bar changes on every step.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncApplying } from "src/gui/sync-dialog/phases/SyncApplying";

describe("SyncApplying", () => {
  test("given 12 of 30 when rendered then the line carries both numbers", () => {
    // given
    const applied = 12;
    const total = 30;

    // when
    render(<SyncApplying applied={applied} total={total} />);

    // then
    expect(screen.getByText("Applying 12 of 30")).toBeVisible();
  });

  test("given 12 of 30 when rendered then the bar carries its value and its maximum", () => {
    // given
    const applied = 12;
    const total = 30;

    // when
    render(<SyncApplying applied={applied} total={total} />);

    // then
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("value", "12");
    expect(bar).toHaveAttribute("max", "30");
  });

  test("given the phase when rendered then nothing announces itself", () => {
    // given
    const applied = 12;
    const total = 30;

    // when
    render(<SyncApplying applied={applied} total={total} />);

    // then
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
