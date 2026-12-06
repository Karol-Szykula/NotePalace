/**
 * @jest-environment jsdom
 *
 * Notes outside the deck folder stay outside sync: their blocks neither shadow the
 * tracked copy nor receive ids, and a record whose only file is outside the
 * root is never pushed, imported or purged.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync";
import { fillMissingBlockIds } from "src/services/commands/sync/fill";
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
  syncedSettings,
} from "../../../helpers/sync-fixtures";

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

describe("planSync outside the deck folder", () => {
  test("given a note inside the root and a copy outside it when planned then the inside file is used", async () => {
    // given
    const trackedPath = "Languages/Q-101.md";
    const outsidePath = "Archive/Q-101.md";
    const vault = vaultWith({
      [trackedPath]: `${formBlock("Q", "A", 101)}\n`,
      [outsidePath]: `${formBlock("Other", "Other", 101)}\n`,
    });
    const settings = await syncedSettings({
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.deckName = "Languages";
    respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.report.decks[0]).toMatchObject({
      awaitingImport: 0,
      upToDate: 1,
      pushed: 0,
    });
    expect(plan.pushes).toEqual([]);
  });

  test("given a record whose only file is outside the deck folder when the note still exists then it is left alone", async () => {
    // given
    const outsidePath = "Archive/Q-101.md";
    const vault = vaultWith({
      [outsidePath]: `${formBlock("Q", "A", 101)}\n`,
    });
    const settings = await syncedSettings({
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.deckName = "Languages";
    respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.pushes).toEqual([]);
    expect(plan.vaultDeletions).toEqual([]);
    expect(plan.noteDeletions).toEqual([]);
    expect(Object.keys(settings.noteLifecycle)).toEqual(["101"]);
  });

  test("given a record whose only file is outside the deck folder and the note is gone when planned then it is not purged", async () => {
    // given
    const outsidePath = "Archive/Q-101.md";
    const vault = vaultWith({
      [outsidePath]: `${formBlock("Q", "A", 101)}\n`,
    });
    const settings = await syncedSettings({
      101: { back: "A", front: "Q", mod: 100 },
    });
    settings.deckName = "Languages";
    respondWithDecks({ Languages: [] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.vaultDeletions).toEqual([]);
    expect(plan.noteDeletions).toEqual([]);
    expect(plan.report).toMatchObject({ deleted: 0, purgedRecords: 0 });
  });

  test("given notes on both sides of the deck folder when planned then the report counts the ones left out", async () => {
    // given
    const trackedPath = "Languages/Q-101.md";
    const outsidePath = "Archive/Q-102.md";
    const vault = vaultWith({
      [trackedPath]: `${formBlock("Q", "A", 101)}\n`,
      [outsidePath]: `${formBlock("Q2", "A2", 102)}\n`,
    });
    const settings = await syncedSettings({});
    settings.deckName = "Languages";
    respondWithDecks({ Languages: [] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.report.outsideRoot).toBe(1);
  });
});

describe("fillMissingBlockIds outside the deck folder", () => {
  test("given an id-less block outside the deck folder matching a known hash when filled then it is left alone", async () => {
    // given
    const outsidePath = "Archive/Q-101.md";
    const before = `${formBlock("Q", "A", null)}\n`;
    const vault = vaultWith({ [outsidePath]: before });
    const settings = createSettings({ deckName: "Languages" });
    settings.noteLifecycle[101] = syncedCleanRecord({
      deck: "",
      hash: await computeContentHash("Q", "A", "math", "Basic"),
      mediaHash: "",
      mod: 100,
      updatedAt: 0,
    });

    // when
    const filled = await fillMissingBlockIds(vault, settings, jsonEngine);

    // then
    expect(filled).toBe(0);
    expect(await readPath(vault, outsidePath)).toBe(before);
  });
});
