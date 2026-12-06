/**
 * Selecting one manual scenario narrows the fixture to that scenario alone, and
 * the preparation must reject anything left outside it.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  existingScenarioCards,
  fixtureDeckRoots,
  loadFixtures,
  manualDecks,
  scopeDeckName,
  selectFixtures,
} from "../../manual/lib/fixtures";
import { verifyIsolation } from "../../manual/lib/verify";

const testsManualDir = path.join(process.cwd(), "tests", "manual");
const fixtures = loadFixtures(testsManualDir);
const tempDirs: string[] = [];

async function tempVault(): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), "notepalace-scenario-"));
  tempDirs.push(folder);
  return folder;
}

async function writeEntry(
  root: string,
  relative: string,
  content = "",
): Promise<void> {
  const target = path.join(root, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

function ankiWith(decks: readonly string[], media: readonly string[]) {
  return {
    deckNames: async () => [...decks],
    mediaFileNames: async () => [...media],
  };
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((folder) => rm(folder, { force: true, recursive: true })),
  );
});

test("given all fixtures when selecting the conflict scenario then only 02 remains", () => {
  // given
  const selector = "conflict";

  // when
  const selected = selectFixtures(fixtures, selector);

  // then
  expect(selected.scenarios.map((scenario) => scenario.id)).toEqual(["02"]);
  expect(selected.media.map((entry) => entry.name)).toEqual([
    "manual-02-scoped.png",
    "manual-02-alt.png",
    "manual-02-reference.png",
  ]);
});

test("given the bare id when selecting then the padded scenario matches", () => {
  // given
  const selector = "2";

  // when
  const selected = selectFixtures(fixtures, selector);

  // then
  expect(selected.scenarios.map((scenario) => scenario.id)).toEqual(["02"]);
});

test("given no selector when selecting then all five scenarios remain", () => {
  // when
  const selected = selectFixtures(fixtures);

  // then
  expect(selected.scenarios).toHaveLength(5);
});

test("given an unknown selector when selecting then the error lists the slugs", () => {
  // given
  const selector = "conflicts";

  // when
  const select = () => selectFixtures(fixtures, selector);

  // then
  expect(select).toThrow(/02 conflict/u);
});

test("given one prepared scenario when reading the deck then it is the shared root", () => {
  // given
  const selected = selectFixtures(fixtures, "conflict");

  // when
  const deck = scopeDeckName(selected);

  // then
  expect(deck).toBe("manual");
});

test("given all scenarios when reading the deck then it is still the shared root", () => {
  // given
  const selected = selectFixtures(fixtures);

  // when
  const deck = scopeDeckName(selected);

  // then
  expect(deck).toBe("manual");
});

test("given the mapping scenario when selected then it holds the custom model and two Anki-only notes", () => {
  // given
  const selector = "mapping";

  // when
  const selected = selectFixtures(fixtures, selector);
  const scenario = selected.scenarios[0];
  const notes = scenario?.notes ?? [];

  // then
  expect(selected.models.map((entry) => entry.modelName)).toEqual([
    "Manual mapping",
  ]);
  expect(notes).toHaveLength(2);
  expect(notes.map((note) => note.target)).toEqual(["scoped", "reference"]);
  expect(notes.map((note) => note.model)).toEqual([
    "Manual mapping",
    "Manual mapping",
  ]);
  expect(notes.map((note) => note.vault)).toEqual([false, false]);
});

test("given the deletion scenario when selected then it holds two clean notes sharing one media file", () => {
  // given
  const selector = "deletion";

  // when
  const selected = selectFixtures(fixtures, selector);
  const notes = selected.scenarios[0]?.notes ?? [];

  // then
  expect(notes).toHaveLength(2);
  expect(notes.map((note) => note.target)).toEqual(["scoped", "reference"]);
  expect(notes.map((note) => note.record)).toEqual(["clean", "clean"]);
  expect(notes.map((note) => note.media)).toEqual([
    ["manual-04.png"],
    ["manual-04.png"],
  ]);
  expect(selected.media.map((entry) => entry.name)).toEqual(["manual-04.png"]);
  expect(notes[0]?.twins).toEqual(["04-reference"]);
});

test("given the no-op scenario when selected then it holds two clean notes sharing one media file", () => {
  // given
  const selector = "noop";

  // when
  const selected = selectFixtures(fixtures, selector);
  const scenario = selected.scenarios[0];
  const notes = scenario?.notes ?? [];

  // then
  expect(notes).toHaveLength(2);
  expect(notes.map((note) => note.target)).toEqual(["scoped", "reference"]);
  expect(notes.map((note) => note.record)).toEqual(["clean", "clean"]);
  expect(notes.map((note) => note.media)).toEqual([
    ["manual-05.png"],
    ["manual-05.png"],
  ]);
  expect(selected.media.map((entry) => entry.name)).toEqual(["manual-05.png"]);
  expect(notes[0]?.twins).toEqual(["05-reference"]);
  expect(scenario?.reference.deck).toBe(
    "reference::05 - Reference out of scope",
  );
});

test("given one prepared scenario when listing its cards then the card sits at the manual root", () => {
  // given
  const selected = selectFixtures(fixtures, "import");

  // when
  const cards = existingScenarioCards(testsManualDir, selected);

  // then
  expect(cards).toEqual(["manual/01-import.md"]);
});

test("given all scenarios when listing their cards then each id leads the name", () => {
  // given
  const selected = selectFixtures(fixtures);

  // when
  const cards = existingScenarioCards(testsManualDir, selected);

  // then
  expect(cards).toEqual([
    "manual/01-import.md",
    "manual/02-conflict.md",
    "manual/03-mapping.md",
    "manual/04-deletion.md",
    "manual/05-noop.md",
  ]);
});

test("given a foreign file in the vault when checking isolation then it is named", async () => {
  // given
  const selected = selectFixtures(fixtures, "conflict");
  const vault = await tempVault();
  await writeEntry(vault, "manual/09 - Stale/note.md");
  const anki = ankiWith(
    manualDecks(selected),
    selected.media.map((entry) => entry.name),
  );

  // when
  const problems = await verifyIsolation({
    anki,
    fixtures: selected,
    ids: new Map(),
    testsManualDir,
    vaultDir: vault,
  });

  // then
  expect(problems).toContain(
    "unexpected manual/09 - Stale/note.md remains in the test vault",
  );
});

test("given a foreign deck in Anki when checking isolation then it is named", async () => {
  // given
  const selected = selectFixtures(fixtures, "conflict");
  const vault = await tempVault();
  const decks = [
    ...fixtureDeckRoots(selected),
    ...manualDecks(selected),
    "manual::09 - Stale",
  ];
  const anki = ankiWith(
    decks,
    selected.media.map((entry) => entry.name),
  );

  // when
  const problems = await verifyIsolation({
    anki,
    fixtures: selected,
    ids: new Map(),
    testsManualDir,
    vaultDir: vault,
  });

  // then
  expect(problems).toContain("unexpected Anki deck manual::09 - Stale remains");
});

test("given a foreign media file in Anki when checking isolation then it is named", async () => {
  // given
  const selected = selectFixtures(fixtures, "conflict");
  const vault = await tempVault();
  const media = [
    ...selected.media.map((entry) => entry.name),
    "manual-09-stale.png",
  ];
  const anki = ankiWith(manualDecks(selected), media);

  // when
  const problems = await verifyIsolation({
    anki,
    fixtures: selected,
    ids: new Map(),
    testsManualDir,
    vaultDir: vault,
  });

  // then
  expect(problems).toContain(
    "unexpected Anki media manual-09-stale.png remains",
  );
});
