/**
 * @jest-environment jsdom
 *
 * The conflict choice is one value with three options: pressing an option
 * reports it, pressing the chosen one again reports nothing, and the group
 * names itself for a screen reader.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  type ConflictChoice,
  SyncConflictChoice,
} from "src/gui/sync-dialog/components/SyncConflictChoice";

describe("SyncConflictChoice", () => {
  test("given an unchosen conflict when Push is pressed then the change carries push", async () => {
    // given
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<SyncConflictChoice onChange={onChange} />);

    // when
    await user.click(screen.getByRole("radio", { name: "Push" }));

    // then
    expect(onChange).toHaveBeenCalledWith("push");
  });

  test("given Push chosen when Pull is pressed then the change carries pull", async () => {
    // given
    const user = userEvent.setup();
    const onChange = jest.fn();
    const value: ConflictChoice = "push";
    render(<SyncConflictChoice onChange={onChange} value={value} />);

    // when
    await user.click(screen.getByRole("radio", { name: "Pull" }));

    // then
    expect(onChange).toHaveBeenCalledWith("pull");
  });

  test("given a chosen option when it is pressed again then no change fires", async () => {
    // given
    const user = userEvent.setup();
    const onChange = jest.fn();
    const value: ConflictChoice = "push";
    render(<SyncConflictChoice onChange={onChange} value={value} />);

    // when
    await user.click(screen.getByRole("radio", { name: "Push" }));

    // then
    expect(onChange).not.toHaveBeenCalled();
  });

  test("given a conflict when rendered then the group names itself", () => {
    // given
    const onChange = jest.fn();

    // when
    render(<SyncConflictChoice onChange={onChange} />);

    // then
    expect(
      screen.getByRole("radiogroup", { name: "Conflict" }),
    ).toBeInTheDocument();
  });
});
