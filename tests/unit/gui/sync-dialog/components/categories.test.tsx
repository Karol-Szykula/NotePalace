/**
 * @jest-environment jsdom
 *
 * The review sections name the direction of each side: a new vault note is
 * "New in vault", a new Anki note is "New in Anki", and an Anki-only note is
 * "Only in Anki".
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncBody } from "src/gui/sync-dialog/components/SyncBody";

const emptyReport: SyncReport = {
  decks: [],
  deleted: 0,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

const quietDeck = {
  awaitingImport: 0,
  conflicts: 0,
  created: 0,
  deckName: "Default",
  exported: 0,
  missing: 0,
  pushed: 0,
  skippedImport: 0,
  skippedUnmapped: 0,
  upToDate: 0,
};

test("given exports and awaiting imports when rendered then the sections name their directions", () => {
  // given
  const report: SyncReport = {
    ...emptyReport,
    decks: [{ ...quietDeck, awaitingImport: 2, exported: 1, upToDate: 0 }],
  };

  // when
  render(<SyncBody report={report} />);

  // then
  expect(screen.getByText("New in Anki")).toBeVisible();
  expect(screen.getByText("Only in Anki")).toBeVisible();
});
