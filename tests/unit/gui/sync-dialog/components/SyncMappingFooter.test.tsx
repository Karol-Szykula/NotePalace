/**
 * @jest-environment jsdom
 *
 * The mapping footer commits the screen or backs out of it, and only asks
 * before leaving when there are changes to lose.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SyncMappingFooter } from "src/gui/sync-dialog/components/SyncMappingFooter";

describe("SyncMappingFooter", () => {
  test("given no changes when Cancel is pressed then onCancel fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onSave = jest.fn();
    render(
      <SyncMappingFooter
        isDirty={isDirty}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );

    // when
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // then
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("given changes when Cancel is pressed then the confirmation appears and onCancel does not fire", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = true;
    const onCancel = jest.fn();
    const onSave = jest.fn();
    render(
      <SyncMappingFooter
        isDirty={isDirty}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );

    // when
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // then
    expect(screen.getByText("Discard changes?")).toBeVisible();
    expect(onCancel).not.toHaveBeenCalled();
  });

  test("given the confirmation when Discard is pressed then onCancel fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = true;
    const onCancel = jest.fn();
    const onSave = jest.fn();
    render(
      <SyncMappingFooter
        isDirty={isDirty}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // when
    await user.click(screen.getByRole("button", { name: "Discard" }));

    // then
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("given the confirmation when Keep editing is pressed then the buttons return", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = true;
    const onCancel = jest.fn();
    const onSave = jest.fn();
    render(
      <SyncMappingFooter
        isDirty={isDirty}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // when
    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    // then
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();
    expect(screen.queryByText("Discard changes?")).not.toBeInTheDocument();
  });

  test("given the buttons when Save is pressed then onSave fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onSave = jest.fn();
    render(
      <SyncMappingFooter
        isDirty={isDirty}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );

    // when
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
