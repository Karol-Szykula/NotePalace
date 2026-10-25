/**
 * @jest-environment jsdom
 *
 * The headless import request mirrors the wizard: every deck note is selected,
 * the vault index and lifecycle feed the decision table, and force marks all
 * notes as Anki wins.
 */
import "obsidian-test-mocks/jest-setup";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import { buildImportRequest } from "src/services/commands/import/request";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { setActiveDocument } from "../../../mocks/obsidian";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
  setActiveDocument();
});

const deckName = "Languages";

function basicNote(noteId: number): AnkiNoteInfo {
  return {
    cards: [noteId],
    fields: {
      Back: { value: "<p>4</p>" },
      Front: { value: "<p>Question</p>" },
    },
    mod: 100,
    modelName: "Basic",
    noteId,
    tags: [],
  };
}

function respondWithDeck(notes: AnkiNoteInfo[], deckNames = [deckName]): void {
  AnkiConnectMock.setResponder((request) => {
    switch (request.action) {
      case "deckNames":
        return { result: deckNames, error: null };
      case "findNotes":
        return { result: notes.map((note) => note.noteId), error: null };
      case "notesInfo": {
        const params = request.params as { notes: number[] };
        return {
          result: notes.filter((note) => params.notes.includes(note.noteId)),
          error: null,
        };
      }
      default:
        return { result: null, error: null };
    }
  });
}

function noteBlock(noteId: number): string {
  return `\`\`\`note-form\n${JSON.stringify({
    back: "4",
    front: "Question",
    id: noteId,
    tags: "",
  })}\n\`\`\`\n`;
}

describe("buildImportRequest", () => {
  test("given a deck when built then selects every note with the wizard defaults", async () => {
    // given
    const notes = [basicNote(101), basicNote(102)];
    const vault = vaultWith({
      [`${deckName}/Question-101.md`]: noteBlock(101),
    });
    const settings = createSettings({
      fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
      noteLifecycle: { 101: syncedCleanRecord(100, "old-hash", 1) },
    });
    respondWithDeck(notes);
    const create = jest.spyOn(vault, "create");
    const modify = jest.spyOn(vault, "modify");

    // when
    const request = await buildImportRequest(new Anki(), vault, settings, {
      deckName,
      force: false,
    });

    // then
    expect(request.notes.map((note) => note.noteId)).toEqual([101, 102]);
    expect(request.decisions).toEqual({ 101: true, 102: true });
    expect(request.ankiWinsNoteIds).toEqual([]);
    expect(request.deckName).toBe(deckName);
    expect(request.targetFolder).toBe("");
    expect(request.fieldMappings).toEqual({
      Basic: { Back: "Back", Front: "Front" },
    });
    expect(request.noteLifecycle).toBe(settings.noteLifecycle);
    expect(request.vaultScan?.tracked.get(101)).toEqual({
      occurrences: 1,
      paths: [`${deckName}/Question-101.md`],
    });
    expect(request.previewStatuses).toBeUndefined();
    expect(create).not.toHaveBeenCalled();
    expect(modify).not.toHaveBeenCalled();
  });

  test("given a block in an ignored directory when built then the vault index omits it", async () => {
    // given
    const ignoredId = 101;
    const vault = vaultWith({
      "Archive/Question-101.md": noteBlock(ignoredId),
    });
    const settings = createSettings({ ignoredDirectories: "Archive" });
    respondWithDeck([basicNote(ignoredId)]);

    // when
    const request = await buildImportRequest(new Anki(), vault, settings, {
      deckName,
      force: false,
    });

    // then
    expect(request.vaultScan?.tracked.has(ignoredId)).toBe(false);
  });

  test("given force when built then marks every note as an Anki win", async () => {
    // given
    respondWithDeck([basicNote(101), basicNote(102)]);
    const vault = vaultWith({});

    // when
    const request = await buildImportRequest(
      new Anki(),
      vault,
      createSettings(),
      { deckName, force: true },
    );

    // then
    expect(request.ankiWinsNoteIds).toEqual([101, 102]);
  });

  test("given a built-in model without a saved mapping when built then uses the built-in pack", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const vault = vaultWith({});

    // when
    const request = await buildImportRequest(
      new Anki(),
      vault,
      createSettings(),
      { deckName, force: false },
    );

    // then
    expect(request.fieldMappings).toEqual({
      Basic: { Back: "Back", Front: "Front" },
    });
  });

  test("given an empty deck when built then returns an empty request", async () => {
    // given
    respondWithDeck([], ["Empty"]);

    // when
    const request = await buildImportRequest(
      new Anki(),
      vaultWith({}),
      createSettings(),
      { deckName: "Empty", force: false },
    );

    // then
    expect(request.notes).toEqual([]);
    expect(request.decisions).toEqual({});
    expect(request.fieldMappings).toEqual({});
  });

  test("given an unknown deck when built then rejects", async () => {
    // given
    respondWithDeck([], ["Other"]);
    const run = buildImportRequest(
      new Anki(),
      vaultWith({}),
      createSettings(),
      { deckName: "Missing", force: false },
    );

    // when
    const rejected = expect(run).rejects.toThrow(
      t("cli.import.deckNotFound", { deck: "Missing" }),
    );

    // then
    await rejected;
  });
});
