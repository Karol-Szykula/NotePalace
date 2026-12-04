/**
 * @jest-environment jsdom
 *
 * The root folder decides what a sync reads: everything inside it is in scope,
 * everything outside is counted and left alone.
 */
import "obsidian-test-mocks/jest-setup";
import {
  deckForPath,
  isOutsideRoot,
  noteFilesInVault,
} from "src/services/vault/vault";
import { vaultWith } from "../../../helpers/vault-with";

const cases: ReadonlyArray<[string, string, boolean]> = [
  ["Notes/A.md", "", false],
  ["Notes/A.md", "Notes", false],
  ["Notes/Biology/A.md", "Notes", false],
  ["Notes/A.md", "Notes/", false],
  ["Notes/A.md", "/Notes", false],
  ["Notes2/A.md", "Notes", true],
  ["Templates/A.md", "Notes", true],
  ["A.md", "Notes", true],
];

test.each(cases)(
  "given the root %p when a note at %p is checked then outside is %p",
  (filePath, rootFolder, expected) => {
    expect(isOutsideRoot(filePath, rootFolder)).toBe(expected);
  },
);

test("given a vault when the root is empty then every markdown file is in scope", () => {
  // given
  const vault = vaultWith({ "Notes/A.md": "", "Templates/B.md": "" });

  // when
  const files = noteFilesInVault(vault, "");

  // then
  expect(files.tracked).toHaveLength(2);
  expect(files.outsideRoot).toHaveLength(0);
});

test("given a vault and a root when the files are split then the rest is counted as outside", () => {
  // given
  const vault = vaultWith({ "Notes/A.md": "", "Templates/B.md": "" });

  // when
  const files = noteFilesInVault(vault, "Notes");

  // then
  expect(files.tracked.map((file) => file.path)).toEqual(["Notes/A.md"]);
  expect(files.outsideRoot.map((file) => file.path)).toEqual([
    "Templates/B.md",
  ]);
});

const decks: ReadonlyArray<[string, string, string]> = [
  ["Notes/Biology/Cell.md", "Notes", "Notes::Biology"],
  ["Notes/Biology/Cell.md", "Notes::Biology", "Notes::Biology"],
  ["Notes/Cell.md", "Notes", "Notes"],
  ["Notes/Biology/Cell.md", "", "Notes::Biology"],
  ["Cell.md", "", "Default"],
];

test.each(decks)(
  "given the root deck %p when the deck of %p is read then it is %p",
  (filePath, deckName, expected) => {
    expect(deckForPath(filePath, deckName)).toBe(expected);
  },
);
