/**
 * @jest-environment jsdom
 *
 * The failure block says what went wrong, announces it as an alert, and lets
 * the reader ask for another try without leaving the dialog.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SyncDialogFailed } from "src/gui/sync/SyncDialogFailed";

describe("SyncDialogFailed", () => {
  test("given a reason when rendered then the reason is shown", () => {
    // given
    const reason = "Anki is not running.";
    const onRetry = jest.fn();

    // when
    render(<SyncDialogFailed onRetry={onRetry} reason={reason} />);

    // then
    expect(screen.getByText(reason)).toBeVisible();
  });

  test("given a failure when Retry is pressed then the callback fires", async () => {
    // given
    const user = userEvent.setup();
    const onRetry = jest.fn();
    render(
      <SyncDialogFailed onRetry={onRetry} reason="Anki is not running." />,
    );

    // when
    await user.click(screen.getByRole("button", { name: "Retry" }));

    // then
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("given a failure when rendered then the message is an alert", () => {
    // given
    const onRetry = jest.fn();

    // when
    render(
      <SyncDialogFailed onRetry={onRetry} reason="Anki is not running." />,
    );

    // then
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The scan failedAnki is not running.",
    );
  });
});
