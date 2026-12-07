/**
 * The export seed is a vault-only pair: both blocks have no id, no media and no
 * Anki deck before the walk, while the target folders still own their roots.
 */
import path from "node:path";
import {
  ankiMediaNames,
  existingScenarioCards,
  fixtureDeckRoots,
  loadFixtures,
  manualDecks,
  seededDecks,
  selectFixtures,
} from "../../manual/lib/fixtures";

const testsManualDir = path.join(process.cwd(), "tests", "manual");
const fixtures = loadFixtures(testsManualDir);

test("given the export scenario when selected then it holds two unexported vault notes and no Anki decks", () => {
  // given
  const selector = "export";

  // when
  const selected = selectFixtures(fixtures, selector);
  const seed = selected.seeds[0];
  const notes = seed?.notes ?? [];

  // then
  expect(selected.scenarios.map((scenario) => scenario.id)).toEqual(["06"]);
  expect(seed?.id).toBe("export");
  expect(seed?.scoped.deck).toBe("manual::export");
  expect(seed?.reference.deck).toBe("reference::export");
  expect(notes).toHaveLength(2);
  expect(notes.map((note) => note.target)).toEqual(["scoped", "reference"]);
  expect(notes.map((note) => note.model)).toEqual(["Basic", "Basic"]);
  expect(notes.map((note) => note.record)).toEqual(["none", "none"]);
  expect(notes.map((note) => note.isUnexported)).toEqual([true, true]);
  expect(notes.map((note) => note.media ?? [])).toEqual([
    ["manual-export.png"],
    ["manual-export.png"],
  ]);
  expect(selected.media.map((entry) => entry.name)).toEqual([
    "manual-export.png",
  ]);
  expect(ankiMediaNames(selected)).toEqual([]);
  expect(seededDecks(selected)).toEqual([]);
  expect(manualDecks(selected)).toEqual([
    "manual::export",
    "reference::export",
  ]);
  expect(fixtureDeckRoots(selected)).toEqual(["manual", "reference"]);
});

test("given the export scenario when listing its card then it sits at the manual root", () => {
  // given
  const selected = selectFixtures(fixtures, "export");

  // when
  const cards = existingScenarioCards(testsManualDir, selected);

  // then
  expect(cards).toEqual(["manual/06-export.md"]);
});
