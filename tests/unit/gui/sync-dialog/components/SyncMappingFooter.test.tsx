/**
 * @jest-environment jsdom
 *
 * The mapping footer commits the screen or backs out of it, and only asks
 * before leaving when there are changes to lose. A failed save swaps the
 * prompt for the reason with Retry and Keep editing.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SyncMappingFooter } from "src/gui/sync-dialog/components/SyncMappingFooter";

function renderFooter(props: {
  isDirty: boolean;
  isSaving?: boolean | undefined;
  onCancel: () => void;
  onDismissSaveFailure: () => void;
  onSave: () => void;
  saveFailure: string | null;
}): void {
  render(
    <SyncMappingFooter
      isDirty={props.isDirty}
      isSaving={props.isSaving ?? false}
      onCancel={props.onCancel}
      onDismissSaveFailure={props.onDismissSaveFailure}
      onSave={props.onSave}
      saveFailure={props.saveFailure}
    />,
  );
}

describe("SyncMappingFooter", () => {
  test("given no changes when Cancel is pressed then onCancel fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });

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
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });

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
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });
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
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // when
    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    // then
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();
    expect(screen.queryByText("Discard changes?")).not.toBeInTheDocument();
  });

  test("given a save in flight when the footer renders then Save is disabled", () => {
    // given
    const isDirty = false;
    const isSaving = true;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();

    // when
    renderFooter({
      isDirty,
      isSaving,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });

    // then
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  test("given a save in flight under the failure prompt when the footer renders then Retry is disabled", () => {
    // given
    const isDirty = false;
    const isSaving = true;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();

    // when
    renderFooter({
      isDirty,
      isSaving,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: "Anki is not running.",
    });

    // then
    expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
  });

  test("given the buttons when Save is pressed then onSave fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: null,
    });

    // when
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test("given a save failure when the footer renders then the prompt shows with Retry and Keep editing", () => {
    // given
    const isDirty = false;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    const saveFailure = "Anki is not running.";

    // when
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure,
    });

    // then
    expect(
      screen.getByText("Saving the mappings failed: Anki is not running."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Keep editing" })).toBeVisible();
  });

  test("given the save failure prompt when Retry is pressed then onSave fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: "Anki is not running.",
    });

    // when
    await user.click(screen.getByRole("button", { name: "Retry" }));

    // then
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test("given the save failure prompt when Keep editing is pressed then onDismissSaveFailure fires", async () => {
    // given
    const user = userEvent.setup();
    const isDirty = false;
    const onCancel = jest.fn();
    const onDismissSaveFailure = jest.fn();
    const onSave = jest.fn();
    renderFooter({
      isDirty,
      onCancel,
      onDismissSaveFailure,
      onSave,
      saveFailure: "Anki is not running.",
    });

    // when
    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    // then
    expect(onDismissSaveFailure).toHaveBeenCalledTimes(1);
  });
});
