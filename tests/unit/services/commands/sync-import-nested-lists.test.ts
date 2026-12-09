/**
 * @jest-environment jsdom
 *
 * An Anki note with a nested list becomes a note-form that keeps the
 * hierarchy.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import { Anki } from "src/services/anki/anki";
import { executeSync } from "src/services/commands/sync";
import { readYamlNotes } from "src/services/notes/document";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  respondWithDecks,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const reportedBack =
  "pomyśle, że:<br><ul><li>pierwszym naturalnym krokiem, który muszę wykonać, aby moja czynność się rozpoczęła<br></li><li><div><div>jakimś dodatkowym drobiazgiem</div></div></li><ul><li>np. kładzenie dłoni na blacie przed komputerem, po którym naturlanie przechodzi się do swojej czynności</li></ul></ul>";

test("given an Anki note with a nested list when synced then the imported block keeps the hierarchy", async () => {
  // given
  const noteId = 101;
  const note = {
    ...basicAnkiNote(noteId, 100, "Q", "A"),
    fields: {
      Back: { value: reportedBack },
      Front: { value: "<p>Q</p>" },
    },
  };
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [note] });

  // when
  await executeSync(new Anki(), vault, settings, jsonEngine);

  // then
  const file = vault.getAbstractFileByPath("Languages/Q-101.md");
  expect(file).toBeInstanceOf(TFile);
  if (!(file instanceof TFile)) {
    throw new Error("expected the imported note to exist");
  }
  const [block] = await readYamlNotes(vault, file, jsonEngine);
  if (block === undefined) {
    throw new Error("expected the imported block to exist");
  }
  expect(block.back).toContain(
    "- pierwszym naturalnym krokiem, który muszę wykonać, aby moja czynność się rozpoczęła",
  );
  expect(block.back).toContain(
    "- jakimś dodatkowym drobiazgiem\n  - np. kładzenie dłoni na blacie przed komputerem, po którym naturlanie przechodzi się do swojej czynności",
  );
});
