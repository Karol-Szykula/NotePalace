/**
 * @jest-environment jsdom
 *
 * Single-note sync reuses the normal lifecycle decisions but only reads and
 * writes the active note's block and Anki note.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { TFile as ObsidianTFile, Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import { syncNote } from "src/services/commands/sync/note";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  mutatingRequests,
  respondWithDecks,
  snapshotSettings,
} from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function fileAt(vault: ObsidianVault, path: string): ObsidianTFile {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} not found`);
  }
  return file as unknown as ObsidianTFile;
}

async function syncAt(
  vault: ObsidianVault,
  settings: ISettings,
  noteId: number | undefined,
) {
  return await syncNote({
    anki: new Anki(),
    file: fileAt(vault, "Languages/Q-101.md"),
    noteId,
    settings,
    vault,
    yaml: jsonEngine,
  });
}

test("given a clean note when synced then it is up to date and Anki is not written", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  if (result.kind !== "synced") {
    throw new Error("expected a synced result");
  }
  expect(result.report.decks[0]).toMatchObject({
    pushed: 0,
    refreshed: 0,
    upToDate: 1,
  });
  expect(mutatingRequests()).toEqual([]);
});

test("given the same id in two files when synced then the duplicate is reported and nothing is written", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
    "Languages/Copy-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result).toEqual({
    kind: "duplicated",
    paths: ["Languages/Q-101.md", "Languages/Copy-101.md"],
  });
  expect(mutatingRequests()).toEqual([]);
});

test("given a vault-newer note when synced then only that note is pushed", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q edited", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  if (result.kind !== "synced") {
    throw new Error("expected a synced result");
  }
  expect(result.report.decks[0]?.pushed).toBe(1);
  expect(mutatingRequests()).toContain("updateNoteFields");
});

test("given an Anki-newer note when synced then only that note is refreshed", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Languages: [basicAnkiNote(101, 200)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  if (result.kind !== "synced") {
    throw new Error("expected a synced result");
  }
  expect(result.report.decks[0]?.refreshed).toBe(1);
  expect(settings.noteLifecycle[101]?.lastMod).toBe(200);
  expect(mutatingRequests()).toEqual([]);
});

test("given a linked note without a record when synced then enrolls it", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = createSettings({
    deckImportSnapshots: {
      Languages: {
        deckName: "Languages",
        fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
        importedAt: 0,
      },
    },
  });
  respondWithDecks({
    Languages: [basicAnkiNote(101, 100, "Q", "A", ["math"])],
  });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  if (result.kind !== "synced") {
    throw new Error("expected a synced result");
  }
  expect(result.report.enrolled).toBe(1);
  expect(settings.noteLifecycle[101]).toBeDefined();
  expect(mutatingRequests()).toEqual([]);
});

test("given a note deleted from Anki when synced then its block and record are removed", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Languages: [] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("deleted");
  expect(vault.getAbstractFileByPath("Languages/Q-101.md")).toBeNull();
  expect(settings.noteLifecycle[101]).toBeUndefined();
});

test("given a block without an id when synced then it is not linked", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", null)}\n`,
  });
  const settings = createSettings();

  // when
  const result = await syncAt(vault, settings, undefined);

  // then
  expect(result).toEqual({ kind: "not-linked" });
  expect(mutatingRequests()).toEqual([]);
});

test("given a folder with no imported deck when synced then the note syncs without a deck list", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
  });
  const settings = createSettings({
    noteLifecycle: {
      101: syncedCleanRecord(
        100,
        await computeContentHash("Q", "A", "math", "Basic"),
        0,
      ),
    },
  });
  respondWithDecks({ Languages: [basicAnkiNote(101, 100)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  expect(mutatingRequests()).toEqual([]);
});

test("given a note Anki keeps in another deck when synced then the folder decides the deck", async () => {
  // given
  const vault = vaultWith({
    "Languages/Q-101.md": `${formBlock("Q edited", "A", 101)}\n`,
  });
  const settings = await snapshotSettings("Languages", {
    101: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({ Untracked: [basicAnkiNote(101, 100)] });

  // when
  const result = await syncAt(vault, settings, 101);

  // then
  expect(result.kind).toBe("synced");
  expect(mutatingRequests()).toContain("changeDeck");
});
