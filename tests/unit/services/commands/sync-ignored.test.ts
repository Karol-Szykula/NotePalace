/**
 * @jest-environment jsdom
 *
 * Ignored directories stay outside sync: their blocks neither shadow tracked
 * files nor receive ids, and an ignored-only record is never pushed, imported
 * or purged.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { fillMissingBlockIds, planSync } from "src/services/commands/sync";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  respondWithDecks,
  snapshotSettings,
} from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

async function readPath(vault: ObsidianVault, path: string): Promise<string> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} not found in mock vault`);
  }
  return vault.read(file);
}

describe("planSync with ignored directories", () => {
  test("given a tracked note and an ignored copy when planned then the tracked file is used", async () => {
    // given
    const trackedPath = "Languages/Q-101.md";
    const ignoredPath = "Archive/Q-101.md";
    const vault = vaultWith({
      [trackedPath]: `${formBlock("Q", "A", 101)}\n`,
      [ignoredPath]: `${formBlock("Other", "Other", 101)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.ignoredDirectories = "Archive";
    respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.decks[0]?.report).toMatchObject({
      upToDate: 1,
      pushed: 0,
      refreshed: 0,
    });
    expect(plan.decks[0]?.pushes).toEqual([]);
    expect(plan.decks[0]?.importRequest).toBeNull();
  });

  test("given a record whose only file is ignored when the note still exists then it is left alone", async () => {
    // given
    const ignoredPath = "Archive/Q-101.md";
    const vault = vaultWith({
      [ignoredPath]: `${formBlock("Q", "A", 101)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.ignoredDirectories = "Archive";
    respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.decks[0]?.pushes).toEqual([]);
    expect(plan.decks[0]?.importRequest).toBeNull();
    expect(plan.decks[0]?.report).toMatchObject({
      missing: 0,
      pushed: 0,
      refreshed: 0,
      upToDate: 0,
    });
    expect(plan.deletions).toEqual([]);
    expect(plan.forgets).toEqual([]);
  });

  test("given a record whose only file is ignored and the note is gone when planned then it is not purged", async () => {
    // given
    const ignoredPath = "Archive/Q-101.md";
    const vault = vaultWith({
      [ignoredPath]: `${formBlock("Q", "A", 101)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.ignoredDirectories = "Archive";
    respondWithDecks({ Languages: [] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.deletions).toEqual([]);
    expect(plan.forgets).toEqual([]);
    expect(plan.report).toMatchObject({ deleted: 0, purgedRecords: 0 });
  });
});

describe("fillMissingBlockIds with ignored directories", () => {
  test("given an id-less block in an ignored directory matching a known hash when filled then it is left alone", async () => {
    // given
    const ignoredPath = "Archive/Q-101.md";
    const before = `${formBlock("Q", "A", null)}\n`;
    const vault = vaultWith({ [ignoredPath]: before });
    const settings = createSettings({ ignoredDirectories: "Archive" });
    settings.noteLifecycle[101] = syncedCleanRecord(
      100,
      await computeContentHash("Q", "A", "math", "Basic"),
      0,
    );

    // when
    const filled = await fillMissingBlockIds(vault, settings, jsonEngine);

    // then
    expect(filled).toBe(0);
    expect(await readPath(vault, ignoredPath)).toBe(before);
  });
});
