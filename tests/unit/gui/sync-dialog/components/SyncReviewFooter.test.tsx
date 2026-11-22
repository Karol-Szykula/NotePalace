/**
 * @jest-environment jsdom
 *
 * The review footer holds Apply behind the missing decisions.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SyncReviewFooter } from "src/gui/sync-dialog/components/SyncReviewFooter";

const onClose = (): void => undefined;

test("given one missing decision when the footer renders then Apply is disabled and the count is named", () => {
  // given
  const onApply = jest.fn();

  // when
  render(
    <SyncReviewFooter
      isApplyDisabled
      missingDecisions={1}
      onApply={onApply}
      onClose={onClose}
    />,
  );

  // then
  expect(screen.getByText("1 decision left")).toBeVisible();
  expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
});

test("given no missing decisions when Apply is pressed then the action fires", async () => {
  // given
  const user = userEvent.setup();
  const onApply = jest.fn();
  render(
    <SyncReviewFooter
      isApplyDisabled={false}
      missingDecisions={0}
      onApply={onApply}
      onClose={onClose}
    />,
  );

  // when
  await user.click(screen.getByRole("button", { name: "Apply" }));

  // then
  expect(onApply).toHaveBeenCalledTimes(1);
});
