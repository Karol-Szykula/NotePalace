/**
 * Preparing the manual vault must leave only the entries the fixture owns, a
 * clean plugin runtime and settings that keep the Anki connection.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { isFixtureDeckName } from "../../manual/lib/fixtures";
import {
  assertPluginInstalled,
  cleanPluginRuntime,
  preparedSettings,
  wipeVault,
} from "../../manual/lib/storage";

const tempDirs: string[] = [];

async function tempVault(): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), "notepalace-manual-"));
  tempDirs.push(folder);
  return folder;
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((folder) => rm(folder, { force: true, recursive: true })),
  );
});

async function writeEntry(
  root: string,
  relative: string,
  content = "",
): Promise<void> {
  const target = path.join(root, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

test("given a vault with junk when wiping then only keep entries remain", async () => {
  // given
  const vault = await tempVault();
  const keepEntries = [".obsidian", ".git", ".gitignore"];
  const junkEntries = ["CompTIA", "test", ".trash"];
  for (const entry of keepEntries) {
    await writeEntry(vault, path.join(entry, "entry.txt"), entry);
  }
  for (const entry of junkEntries) {
    await writeEntry(vault, path.join(entry, "note.md"), entry);
  }

  // when
  const removed = await wipeVault(vault);

  // then
  expect(removed.sort()).toEqual([...junkEntries].sort());
  for (const entry of keepEntries) {
    await expect(
      readFile(path.join(vault, entry, "entry.txt"), "utf8"),
    ).resolves.toBe(entry);
  }
  for (const entry of junkEntries) {
    await expect(
      readFile(path.join(vault, entry, "note.md"), "utf8"),
    ).rejects.toThrow();
  }
});

test("given runtime files when cleaning the plugin then they are gone", async () => {
  // given
  const vault = await tempVault();
  const plugin = path.join(vault, ".obsidian", "plugins", "notepalace");
  const runtime = [
    path.join(plugin, "manual-state.json"),
    path.join(plugin, "packs", "Basic.json"),
    path.join(vault, ".obsidian", "workspace.json"),
    path.join(vault, ".obsidian", "workspace-mobile.json"),
  ];
  for (const file of runtime) {
    await writeEntry(vault, path.relative(vault, file), "{}");
  }

  // when
  await cleanPluginRuntime(vault);

  // then
  for (const file of runtime) {
    await expect(readFile(file, "utf8")).rejects.toThrow();
  }
});

test("given stored settings when preparing then only the fixture records remain", () => {
  // given
  const record = syncedCleanRecord({
    deck: "manual::02 - Conflict in scope",
    hash: "fixture-hash",
    mediaHash: "fixture-media",
    mod: 20,
    updatedAt: 0,
  });
  const stored = {
    ankiConnectPermission: true,
    ankiConnectUrl: "http://127.0.0.1:9999",
    customKey: "value",
    fieldMappings: { Basic: { Front: "Front" } },
    noteLifecycle: { "101": { lastDeck: "Old" } },
  };
  const scope = { deckName: "manual" };

  // when
  const next = preparedSettings(stored, scope, { 202: record });

  // then
  expect(next).toEqual({
    ankiConnectPermission: true,
    ankiConnectUrl: "http://127.0.0.1:8765",
    deckName: "manual",
    noteLifecycle: { 202: record },
  });
});

test("given a custom AnkiConnect URL when preparing then it is kept", () => {
  // given
  const scope = {
    ankiConnectUrl: "http://127.0.0.1:20000",
    deckName: "manual",
  };

  // when
  const next = preparedSettings({}, scope);

  // then
  expect(next).toEqual({
    ankiConnectUrl: "http://127.0.0.1:20000",
    deckName: "manual",
    noteLifecycle: {},
  });
});

test("given deck names when selecting the fixture roots then only their tree matches", () => {
  // given
  const deckNames = [
    "Default",
    "manual",
    "manual::01 - Import in scope",
    "reference::05 - Reference outside root",
    "manualbook",
    "referencebook",
  ];
  const roots = ["manual", "reference"];

  // when
  const fixtureDecks = deckNames.filter((name) =>
    isFixtureDeckName(name, roots),
  );

  // then
  expect(fixtureDecks).toEqual([
    "manual",
    "manual::01 - Import in scope",
    "reference::05 - Reference outside root",
  ]);
});

test("given no plugin when checking it then the preparation names the build step", async () => {
  // given
  const vault = await tempVault();

  // when
  const check = assertPluginInstalled(vault);

  // then
  await expect(check).rejects.toThrow("pnpm run dev");
});

test("given an installed plugin when checking it then the preparation passes", async () => {
  // given
  const vault = await tempVault();
  const plugin = path.join(vault, ".obsidian", "plugins", "notepalace");
  for (const file of ["main.js", "manifest.json", "styles.css"]) {
    await writeEntry(vault, path.relative(vault, path.join(plugin, file)), "");
  }

  // when
  const check = assertPluginInstalled(vault);

  // then
  await expect(check).resolves.toBeUndefined();
});
