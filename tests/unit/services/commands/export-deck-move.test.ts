/**
 * @jest-environment jsdom
 *
 * Contract: a pushed note lands in the deck its file's folder names, and the
 * deck move targets the note's cards.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { executeExport } from "src/services/commands/export/deck";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { ankiResponder } from "../../../helpers/anki-responder";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";
import { jsonEngine } from "../../../helpers/json-engine";
import { basicAnkiNote, formBlock } from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();
const noteId = 1234567890;

async function vaultNewerSettings() {
  return createSettings({
    noteLifecycle: {
      [noteId]: syncedCleanRecord(
        100,
        await computeContentHash("Q", "A", "math", "Basic"),
        0,
      ),
    },
  });
}

async function exportFolder(folder: string, fileName: string): Promise<void> {
  const vault = vaultWith({
    [`${folder}/${fileName}`]: `${formBlock("Q edited", "A", noteId)}\n`,
  });
  await executeExport(
    new Anki(),
    vault,
    await vaultNewerSettings(),
    {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: { deckName: folder, kind: "deck" },
    },
    jsonEngine,
  );
}

function changeDeckActions() {
  return responder.multiActions("changeDeck");
}

function createdDecks(): unknown[] {
  return responder.state.requests
    .filter((request) => request.action === "createDeck")
    .map((request) => request.params["deck"]);
}

describe("export moves a pushed note to its folder's deck", () => {
  test("given a note living in another Anki deck when exported then its cards move to the folder's deck", async () => {
    // given
    responder.respondWith({
      decks: { Languages: [] },
      notes: [basicAnkiNote(noteId, 100)],
    });

    // when
    await exportFolder("Languages", "VaultNewer.md");

    // then
    expect(changeDeckActions()).toHaveLength(1);
    expect(changeDeckActions()[0]?.params).toEqual({
      cards: [7],
      deck: "Languages",
    });
  });

  test("given a folder whose deck Anki does not have when exported then the deck is created first", async () => {
    // given
    responder.respondWith({ notes: [basicAnkiNote(noteId, 100)] });

    // when
    await exportFolder("Science", "VaultNewer.md");

    // then
    expect(createdDecks()).toEqual(["Science"]);
    expect(changeDeckActions()[0]?.params).toEqual({
      cards: [7],
      deck: "Science",
    });
  });
});
