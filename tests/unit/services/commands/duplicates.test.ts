/**
 * @jest-environment jsdom
 *
 * Every command reports a note id that appears more than once in the vault and
 * skips it instead of acting on an arbitrary copy.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import {
  executeImport,
  type ExecuteImportRequest,
} from "src/services/commands/import/deck";
import { planExport } from "src/services/commands/export/plan";
import { scanVaultBlocks } from "src/services/commands/export/scan";
import { fillMissingBlockIds, planSync } from "src/services/commands/sync";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import { vaultScan } from "../../../helpers/vault-index";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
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

const noteId = 101;
const firstPath = "Languages/A.md";
const secondPath = "Languages/B.md";

async function readPath(vault: ObsidianVault, path: string): Promise<string> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} not found`);
  }
  return vault.read(file);
}

describe("import with a duplicated note id", () => {
  test("given two files with the same id when imported then the note is skipped and reported", async () => {
    // given
    const firstContent = `${formBlock("Q", "A", noteId)}\n`;
    const secondContent = `${formBlock("Q", "A", noteId)}\n`;
    const vault = vaultWith({
      [firstPath]: firstContent,
      [secondPath]: secondContent,
    });
    const request: ExecuteImportRequest = {
      ankiWinsNoteIds: [],
      decisions: { [noteId]: true },
      deckName: "Languages",
      fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
      noteLifecycle: {},
      notes: [basicAnkiNote(noteId, 100)],
      previewStatuses: undefined,
      targetFolder: "",
      vaultScan: vaultScan({ [noteId]: [firstPath, secondPath] }),
    };

    // when
    const report = await executeImport(new Anki(), vault, request, jsonEngine);

    // then
    expect(report.duplicated).toBe(1);
    expect(report.duplicates).toEqual([
      { noteId, occurrences: 2, paths: [firstPath, secondPath] },
    ]);
    expect(report.created).toBe(0);
    expect(report.overwritten).toBe(0);
    expect(vault.getMarkdownFiles()).toHaveLength(2);
  });
});

describe("export with a duplicated note id", () => {
  test("given two blocks with the same id when planned then nothing is exported and the id is reported", async () => {
    // given
    AnkiConnectMock.setResponder((request) =>
      request.action === "notesInfo"
        ? { result: [], error: null }
        : { result: null, error: null },
    );
    const vault = vaultWith({
      [firstPath]: `${formBlock("Q", "A", noteId)}\n`,
      [secondPath]: `${formBlock("Q", "A", noteId)}\n`,
    });
    const scan = await scanVaultBlocks(vault, "", jsonEngine);

    // when
    const plan = await planExport(new Anki(), vault, createSettings(), scan, {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: { deckName: "Languages", kind: "deck" },
    });

    // then
    expect(scan.duplicates).toEqual([
      { noteId, occurrences: 2, paths: [firstPath, secondPath] },
    ]);
    expect(plan.report.duplicated).toBe(1);
    expect(plan.creates).toHaveLength(0);
    expect(plan.pushes).toHaveLength(0);
  });
});

describe("sync with a duplicated note id", () => {
  test("given two files with the same id when planned then the note is skipped and reported", async () => {
    // given
    const vault = vaultWith({
      [firstPath]: `${formBlock("Q", "A", noteId)}\n`,
      [secondPath]: `${formBlock("Q", "A", noteId)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      [noteId]: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: [basicAnkiNote(noteId, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.report.duplicated).toBe(1);
    expect(plan.decks[0]?.pushes).toHaveLength(0);
    expect(plan.decks[0]?.importRequest).toBeNull();
    expect(plan.deletions).toHaveLength(0);
  });

  test("given one copy remains when planned then the note syncs normally", async () => {
    // given
    const vault = vaultWith({
      [firstPath]: `${formBlock("Q", "A", noteId)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      [noteId]: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: [basicAnkiNote(noteId, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.report.duplicated).toBe(0);
    expect(plan.decks[0]?.report.upToDate).toBe(1);
  });
});

describe("fill with an id that already exists", () => {
  test("given an id-less block matching a known id when filled then it is left alone", async () => {
    // given
    const existingPath = "Languages/Existing.md";
    const idlessPath = "Languages/Copy.md";
    const idlessContent = `${formBlock("Q", "A", null)}\n`;
    const vault = vaultWith({
      [existingPath]: `${formBlock("Q", "A", noteId)}\n`,
      [idlessPath]: idlessContent,
    });
    const settings = createSettings();
    settings.noteLifecycle[noteId] = syncedCleanRecord(
      100,
      await computeContentHash("Q", "A", "math", "Basic"),
      0,
    );

    // when
    const filled = await fillMissingBlockIds(vault, settings, jsonEngine);

    // then
    expect(filled).toBe(0);
    expect(await readPath(vault, idlessPath)).toBe(idlessContent);
  });
});
