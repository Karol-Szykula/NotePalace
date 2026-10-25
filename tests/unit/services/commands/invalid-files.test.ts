/**
 * @jest-environment jsdom
 *
 * A file that holds more than one note-form block is reported and left alone:
 * its notes are not indexed, imported, exported or synced.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { TFile as ObsidianTFile, Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import {
  executeImport,
  type ExecuteImportRequest,
} from "src/services/commands/import/deck";
import { planExport } from "src/services/commands/export/plan";
import { scanVaultBlocks } from "src/services/commands/export/scan";
import { planSync } from "src/services/commands/sync";
import { syncNote } from "src/services/commands/sync/note";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import { collectVaultScan } from "src/services/vault/vault";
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
const sharedPath = "Languages/Shared.md";
const sharedContent = `${formBlock("Q", "A", noteId)}\n${formBlock("Q", "A", 102)}\n`;

async function readPath(vault: ObsidianVault, path: string): Promise<string> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} not found`);
  }
  return vault.read(file);
}

describe("import into a file with more than one note", () => {
  test("given a note whose id sits in a file with two blocks when imported then no file is written", async () => {
    // given
    const vault = vaultWith({ [sharedPath]: sharedContent });
    const scan = await collectVaultScan(vault, "");
    const request: ExecuteImportRequest = {
      ankiWinsNoteIds: [],
      decisions: { [noteId]: true },
      deckName: "Languages",
      fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
      noteLifecycle: {},
      notes: [basicAnkiNote(noteId, 100)],
      previewStatuses: undefined,
      targetFolder: "",
      vaultScan: scan,
    };

    // when
    const report = await executeImport(new Anki(), vault, request, jsonEngine);

    // then
    expect(report.created).toBe(0);
    expect(report.overwritten).toBe(0);
    const reread = await readPath(vault, sharedPath);
    expect(reread).toBe(sharedContent);
    expect(vault.getMarkdownFiles()).toHaveLength(1);
  });
});

describe("export from a file with more than one note", () => {
  test("given a file with two blocks when scanned then nothing is exported from it", async () => {
    // given
    AnkiConnectMock.setResponder((request) =>
      request.action === "notesInfo"
        ? { result: [], error: null }
        : { result: null, error: null },
    );
    const vault = vaultWith({ [sharedPath]: sharedContent });
    const scan = await scanVaultBlocks(vault, "", jsonEngine);

    // when
    const plan = await planExport(new Anki(), vault, createSettings(), scan, {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: { deckName: "Languages", kind: "deck" },
    });

    // then
    expect(scan.locations).toEqual([]);
    expect(scan.invalidFiles).toEqual([{ blocks: 2, path: sharedPath }]);
    expect(plan.creates).toHaveLength(0);
    expect(plan.pushes).toHaveLength(0);
  });

  test("given a valid file whose id also sits in a file with two blocks when exported then that block is skipped", async () => {
    // given
    AnkiConnectMock.setResponder((request) =>
      request.action === "notesInfo"
        ? { result: [], error: null }
        : { result: null, error: null },
    );
    const validPath = "Languages/Good.md";
    const vault = vaultWith({
      [validPath]: `${formBlock("Q", "A", noteId)}\n`,
      [sharedPath]: sharedContent,
    });
    const scan = await scanVaultBlocks(vault, "", jsonEngine);

    // when
    const plan = await planExport(new Anki(), vault, createSettings(), scan, {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: { deckName: "Languages", kind: "deck" },
    });

    // then
    expect(scan.invalidIds).toEqual(new Set([noteId, 102]));
    expect(plan.creates).toHaveLength(0);
    expect(plan.pushes).toHaveLength(0);
  });
});

describe("sync with a file holding more than one note", () => {
  test("given a note whose id sits in a file with two blocks when planned then the note is skipped", async () => {
    // given
    const vault = vaultWith({ [sharedPath]: sharedContent });
    const settings = await snapshotSettings("Languages", {
      [noteId]: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: [basicAnkiNote(noteId, 100)] });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    expect(plan.decks[0]?.pushes).toHaveLength(0);
    expect(plan.decks[0]?.importRequest).toBeNull();
    expect(plan.deletions).toHaveLength(0);
  });

  test("given the active note in a file with two blocks when synced then the result names the file", async () => {
    // given
    const vault = vaultWith({ [sharedPath]: sharedContent });
    const settings = await snapshotSettings("Languages", {
      [noteId]: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: [basicAnkiNote(noteId, 100)] });
    const file = vault.getAbstractFileByPath(sharedPath);
    if (!(file instanceof TFile)) {
      throw new Error(`${sharedPath} not found`);
    }

    // when
    const result = await syncNote({
      anki: new Anki(),
      file: file as unknown as ObsidianTFile,
      noteId,
      settings,
      vault,
      yaml: jsonEngine,
    });

    // then
    expect(result).toEqual({ kind: "invalid", paths: [sharedPath] });
    const reread = await readPath(vault, sharedPath);
    expect(reread).toBe(sharedContent);
  });
});
