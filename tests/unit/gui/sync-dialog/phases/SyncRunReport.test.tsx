/**
 * @jest-environment jsdom
 *
 * The final report names what was actually written, grouped by outcome, and can
 * be copied as text.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import type { ExportDraft } from "src/services/commands/push";
import type { SyncApplied } from "src/services/commands/sync/apply";
import type { PlannedConflict } from "src/services/commands/sync/scan";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { SyncResult } from "src/gui/sync-dialog/phases/SyncResult";
import { basicAnkiNote } from "../../../../helpers/sync-fixtures";

function appliedFixture(): SyncApplied {
  return {
    enrollments: [
      {
        front: "Enrolled note",
        noteId: 103,
        path: "Languages/Enrolled.md",
        record: syncedCleanRecord({
          deck: "Languages",
          hash: "hash",
          mediaHash: "",
          mod: 100,
        }),
      },
    ],
    exports: [],
    imports: [
      {
        deckName: "Languages",
        fields: { back: "A", front: "Q", tags: "math" },
        mediaNames: [],
        mod: 100,
        model: "Basic",
        noteId: 101,
      },
    ],
    pulls: [
      {
        block: {
          back: "A2",
          extra: {},
          front: "Q2",
          id: 102,
          model: "Basic",
          tags: "math",
        },
        deckName: "Languages",
        file: "Languages/Q-102.md",
        note: basicAnkiNote(102, 200, "Q2", "A2"),
        status: "synced.diverged",
      } satisfies PlannedConflict,
    ],
    pushes: [
      {
        file: "Languages/Q-104.md",
        hash: "hash",
        mediaHash: "media",
        note: new CustomMappedNote({
          deckName: "Languages",
          fields: { Front: "Q4" },
          modelName: "Basic",
          noteId: 104,
          reversed: false,
        }),
        source: basicAnkiNote(104, 100, "Q4", "A4"),
      },
    ],
    noteDeletions: [],
    vaultDeletions: [
      { noteId: 401, path: "Languages/Gone.md" },
      { noteId: 402, path: null },
      { noteId: 403, path: null },
    ],
  };
}

test("given applied notes when the result renders then it groups them by outcome", () => {
  // given
  const applied = appliedFixture();

  // when
  render(<SyncResult applied={7} data={applied} outcome="done" />);

  // then
  expect(screen.getByRole("heading", { name: "New in vault 1" })).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Updates pushed to Anki 1" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Pulled from Anki 1" }),
  ).toBeVisible();
  expect(screen.getByRole("heading", { name: "Enrolled 1" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Deletions 1" })).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Forgotten records 2" }),
  ).toBeVisible();
  expect(screen.getByText("Languages/Gone.md")).toBeVisible();
  expect(screen.getByText("Note 402")).toBeVisible();
  expect(screen.getByText("Note 403")).toBeVisible();
});

function exportDraft(): ExportDraft {
  return {
    file: "manual/export/Q.md",
    front: "Exported note",
    hash: "hash",
    mediaHash: "",
    note: new CustomMappedNote({
      deckName: "manual::export",
      fields: { Front: "Q" },
      modelName: "Basic",
      noteId: 105,
      reversed: false,
    }),
  };
}

test("given an export when the result renders then it lists under New in Anki", () => {
  // given
  const applied = { ...appliedFixture(), exports: [exportDraft()] };

  // when
  render(<SyncResult applied={8} data={applied} outcome="done" />);

  // then
  expect(screen.getByRole("heading", { name: "New in Anki 1" })).toBeVisible();
  expect(screen.getByText("Exported note")).toBeVisible();
});

test("given an Anki note deletion when the result renders then it lists under deletions", () => {
  // given
  const applied = {
    ...appliedFixture(),
    noteDeletions: [{ front: "Gone in Anki", noteId: 404 }],
  };

  // when
  render(<SyncResult applied={8} data={applied} outcome="done" />);

  // then
  expect(screen.getByRole("heading", { name: "Deletions 2" })).toBeVisible();
  expect(screen.getByText("Gone in Anki")).toBeVisible();
});

test("given a grouped report when Copy report is pressed then the text contains the groups and notes", async () => {
  // given
  const user = userEvent.setup();
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  render(<SyncResult applied={7} data={appliedFixture()} outcome="done" />);

  // when
  await user.click(screen.getByRole("button", { name: "Copy report" }));

  // then
  expect(writeText).toHaveBeenCalledWith(
    expect.stringContaining("New in vault 1"),
  );
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Q4"));
  expect(writeText).toHaveBeenCalledWith(
    expect.stringContaining("Languages/Gone.md"),
  );
});
