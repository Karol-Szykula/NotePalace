/**
 * @jest-environment jsdom
 *
 * The scanning line counts what has been read, in the singular or the plural,
 * and announces itself while it changes.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncDialogScanning } from "src/gui/sync/SyncDialogScanning";

describe("SyncDialogScanning", () => {
  test("given a count when rendered then the line carries it", () => {
    // given
    const scanned = 128;

    // when
    render(<SyncDialogScanning scanned={scanned} />);

    // then
    expect(screen.getByText("Scanning… 128 notes")).toBeVisible();
  });

  test("given one note when rendered then the line is singular", () => {
    // given
    const scanned = 1;

    // when
    render(<SyncDialogScanning scanned={scanned} />);

    // then
    expect(screen.getByText("Scanning… 1 note")).toBeVisible();
  });

  test("given a count when rendered then the counting line is not announced", () => {
    // given
    const scanned = 5;

    // when
    render(<SyncDialogScanning scanned={scanned} />);

    // then
    expect(screen.getByText("Scanning… 5 notes")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Scanning");
    expect(screen.getByRole("status")).not.toHaveTextContent("5 notes");
  });
});
