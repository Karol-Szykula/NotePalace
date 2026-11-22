/**
 * @jest-environment jsdom
 *
 * Each destructive case names what Apply will remove or forget and reports its
 * checkbox state back to the review.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SyncDeletionConfirmation,
  type DeletionConfirmation,
  type DeletionConfirmationKind,
} from "src/gui/sync-dialog/components/SyncDeletionConfirmation";

function confirmation(
  kind: DeletionConfirmationKind,
  overrides: Partial<DeletionConfirmation> = {},
): DeletionConfirmation {
  return {
    count: 1,
    isConfirmed: false,
    kind,
    onChange: () => undefined,
    ...overrides,
  };
}

const confirmations = [
  {
    count: 2,
    kind: "delete",
    label: "Delete 2 notes from the vault",
  },
  {
    count: 1,
    kind: "forgetAnkiGone",
    label: "Forget 1 record whose Anki note is gone",
  },
  {
    count: 1,
    kind: "forgetVaultGone",
    label: "Forget 1 record whose vault file is gone",
  },
] as const;

test("given an unchecked destructive confirmation when it is checked then it reports true", async () => {
  // given
  const user = userEvent.setup();
  const onChange = jest.fn();
  const kind: DeletionConfirmationKind = "delete";
  const data = confirmation(kind, { onChange });
  render(<SyncDeletionConfirmation confirmation={data} />);
  const checkbox = screen.getByRole("checkbox", {
    name: "Delete 1 note from the vault",
  });

  // when
  await user.click(checkbox);

  // then
  expect(onChange).toHaveBeenCalledWith(true);
});

test.each(confirmations)(
  "given a $kind confirmation when rendered then it names its outcome",
  ({ count, kind, label }) => {
    // given
    const data = confirmation(kind, { count });

    // when
    render(<SyncDeletionConfirmation confirmation={data} />);

    // then
    expect(screen.getByText(label)).toBeVisible();
  },
);
