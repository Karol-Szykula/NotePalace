/**
 * @jest-environment jsdom
 *
 * A saved pack that no longer matches the live model fields cannot import or
 * enroll notes with empty values; remapping the fields makes the next plan work.
 */
import "obsidian-test-mocks/jest-setup";
import { noteShapeFor } from "src/entities/note-shapes";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync/plan";
import {
  notePackVersion,
  savePack,
  type NotePack,
} from "src/services/notes/packs";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  respondWithDecks,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function customPack(mapping: NotePack["mapping"]): NotePack {
  return {
    formTemplate: noteShapeFor("Custom"),
    mapping,
    modelName: "Custom",
    packVersion: notePackVersion,
  };
}

function customNote(noteId: number) {
  return {
    ...basicAnkiNote(noteId, 100),
    fields: {
      Front: { value: "<p>Q</p>" },
      Back: { value: "<p>A</p>" },
    },
    modelName: "Custom",
  };
}

test("given a saved pack with stale fields when planned then the model is blocked under Needs mapping", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  await savePack(vault, customPack({ Przód: "Front", Tył: "Back" }));
  respondWithDecks({ Languages: [customNote(101)] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.imports).toEqual([]);
  expect(plan.blockedModels).toEqual([
    {
      count: 1,
      modelName: "Custom",
      notes: [{ front: "Q", noteId: 101 }],
    },
  ]);
  expect(plan.report.decks[0]).toMatchObject({
    created: 0,
    skippedUnmapped: 1,
  });
});

test("given a remapped model when planned again then the note imports", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  await savePack(vault, customPack({ Przód: "Front", Tył: "Back" }));
  respondWithDecks({ Languages: [customNote(101)] });
  await planSync(new Anki(), vault, settings, jsonEngine);
  await savePack(vault, customPack({ Front: "Front", Back: "Back" }));

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.imports).toHaveLength(1);
  expect(plan.imports[0]?.fields.front).toBe("Q");
  expect(plan.blockedModels).toEqual([]);
});

test("given a tracked note with a stale pack when planned then it does not enroll", async () => {
  // given
  const noteId = 202;
  const path = "Languages/Q-202.md";
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", noteId)}\n` });
  const settings = createSettings({});
  await savePack(vault, customPack({ Przód: "Front", Tył: "Back" }));
  respondWithDecks({ Languages: [customNote(noteId)] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.enrollments).toEqual([]);
  expect(settings.noteLifecycle[noteId]).toBeUndefined();
  expect(plan.blockedModels[0]).toMatchObject({
    count: 1,
    modelName: "Custom",
  });
  expect(plan.report.decks[0]).toMatchObject({ skippedUnmapped: 1 });
});
