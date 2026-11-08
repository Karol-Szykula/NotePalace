/**
 * @jest-environment jsdom
 *
 * The empty state is the summary alone, centred, with nothing to press under
 * it.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncEmpty } from "src/gui/sync-dialog/phases/SyncEmpty";

describe("SyncEmpty", () => {
  test("given no counts when rendered then the empty summary carries its modifier", () => {
    // given
    const summary = { changes: 0, conflicts: 0, deletions: 0 };

    // when
    render(<SyncEmpty summary={summary} />);

    // then
    const line = screen.getByText("No changes");
    expect(line).toBeVisible();
    expect(line).toHaveClass("notepalace-sync-dialog__summary--empty");
  });
});
