/**
 * @jest-environment jsdom
 *
 * The reference row names what is wrong and lists where the trouble is, with
 * nothing to press and no decision to make.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { SyncReferenceRow } from "src/gui/sync-dialog/components/SyncReferenceRow";

const label = "Note 42";

describe("SyncReferenceRow", () => {
  test("given one reference when rendered then the label and the reference are shown", () => {
    // given
    const references = ["Languages/French/Verbs.md"];

    // when
    render(<SyncReferenceRow label={label} references={references} />);

    // then
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.getByText(references[0] ?? "")).toBeVisible();
  });

  test("given three references when rendered then each one is a list item", () => {
    // given
    const references = [
      "Languages/French/Verbs.md",
      "Languages/French/Nouns.md",
      "Archive/Verbs.md",
    ];

    // when
    render(<SyncReferenceRow label={label} references={references} />);

    // then
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  test("given a reference row when rendered then there is nothing to press", () => {
    // given
    const references = ["2 note-form blocks"];

    // when
    render(<SyncReferenceRow label={label} references={references} />);

    // then
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});
