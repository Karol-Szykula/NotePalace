/**
 * @jest-environment jsdom
 *
 * The note row names the note, carries the status chip and folds its details
 * behind a whole-line trigger that reports its state, while the control in the
 * action slot stays out of that trigger.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SyncConflictChoice } from "src/gui/sync-dialog/components/SyncConflictChoice";
import { SyncNoteRow } from "src/gui/sync-dialog/components/SyncNoteRow";

const chip = {
  kind: "create" as const,
  label: "new",
  tooltip: "The note is new in the vault",
};
const details = { rationale: "It creates a file." };
const title = "Card";

describe("SyncNoteRow", () => {
  test("given a row with details when its line is pressed then the details are shown", async () => {
    // given
    const user = userEvent.setup();
    render(<SyncNoteRow chip={chip} details={details} title={title} />);

    // when
    await user.click(screen.getByRole("button", { name: /Card/ }));

    // then
    expect(screen.getByText("Rationale")).toBeVisible();
  });

  test("given a row shown expanded when its line is pressed then the details are hidden", async () => {
    // given
    const user = userEvent.setup();
    render(
      <SyncNoteRow
        chip={chip}
        details={details}
        isExpandedByDefault
        title={title}
      />,
    );

    // when
    await user.click(screen.getByRole("button", { name: /Card/ }));

    // then
    expect(screen.getByText("Rationale")).not.toBeVisible();
  });

  test("given a row told to start expanded then its details are shown on mount", () => {
    // given
    const isExpandedByDefault = true;

    // when
    render(
      <SyncNoteRow
        chip={chip}
        details={details}
        isExpandedByDefault={isExpandedByDefault}
        title={title}
      />,
    );

    // then
    expect(screen.getByText("Rationale")).toBeVisible();
  });

  test("given a row with an action when the action is pressed then the details stay hidden", async () => {
    // given
    const user = userEvent.setup();
    const onChoice = jest.fn();
    render(
      <SyncNoteRow
        action={<SyncConflictChoice onChange={onChoice} />}
        chip={chip}
        details={details}
        title={title}
      />,
    );

    // when
    await user.click(screen.getByRole("radio", { name: "Push" }));

    // then
    expect(onChoice).toHaveBeenCalledWith("push");
    expect(screen.getByText("Rationale")).not.toBeVisible();
  });

  test("given a row without details then there is no trigger", () => {
    // given
    const quietChip = {
      kind: "quiet" as const,
      label: "same",
      tooltip: "Both sides hold the same note",
    };

    // when
    render(<SyncNoteRow chip={quietChip} title={title} />);

    // then
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
