/**
 * @jest-environment jsdom
 *
 * Planning an export finds a vault-only block, resolves its model pack and
 * deck, and leaves the vault untouched.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import { noteShapeFor } from "src/entities/note-shapes";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync/plan";
import { computeContentHash } from "src/services/notes/content-hash";
import { serializeYamlNote } from "src/services/notes/document";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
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
  mutatingRequests,
  respondWithDecks,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function customBlock(front: string, back: string, model: string): string {
  return `${serializeYamlNote(
    { back, extra: {}, front, id: undefined, model, tags: "math" },
    jsonEngine,
  )}\n`;
}

async function readContent(path: string, vault: ReturnType<typeof vaultWith>) {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} is missing`);
  }
  return await vault.read(file);
}

test("given a vault-only block when planned then it exports to the deck derived from its folder", async () => {
  // given
  const path = "manual/export/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  respondWithDecks({ Default: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports).toHaveLength(1);
  expect(plan.exports[0]).toMatchObject({ file: path, front: "Q" });
  expect(plan.exports[0]?.note.deckName).toBe("manual::export");
  expect(plan.exports[0]?.note.modelName).toBe("Basic");
  expect(plan.exports[0]?.note.fields).toEqual({
    Back: "<p>A</p>",
    Front: "<p>Q</p>",
  });
  expect(plan.report.decks).toEqual([
    expect.objectContaining({ deckName: "manual::export", exported: 1 }),
  ]);
  expect(mutatingRequests()).toEqual([]);
});

test("given a cloze block when planned then the export uses the cloze pack", async () => {
  // given
  const path = "manual/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({
    [path]: `${serializeYamlNote(
      {
        back: "Extra",
        extra: {},
        front: "{{c1::Q}}",
        id: undefined,
        model: "Cloze",
        tags: "math",
      },
      jsonEngine,
    )}\n`,
  });
  respondWithDecks({ Default: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports[0]?.note.fields).toEqual({
    "Back Extra": "<p>Extra</p>",
    Text: "<p>{{c1::Q}}</p>",
  });
});

test("given a block without a pack when planned then it is blocked under its model", async () => {
  // given
  const model = "Exotic";
  const path = "manual/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: customBlock("Q", "A", model) });
  respondWithDecks({ Default: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports).toEqual([]);
  expect(plan.blockedModels).toEqual([
    {
      count: 1,
      modelName: model,
      notes: [{ file: path, front: "Q" }],
    },
  ]);
  expect(plan.report.decks[0]).toMatchObject({
    exported: 0,
    skippedUnmapped: 1,
  });
});

test("given a saved pack when planned then the export uses the model's field mapping", async () => {
  // given
  const model = "Exotic";
  const path = "manual/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: customBlock("Q", "A", model) });
  const pack: NotePack = {
    formTemplate: noteShapeFor(model),
    mapping: { Answer: "Back", Question: "Front" },
    modelName: model,
    packVersion: notePackVersion,
  };
  await savePack(vault, pack);
  respondWithDecks({ Default: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports).toHaveLength(1);
  expect(plan.exports[0]?.note.modelName).toBe(model);
  expect(plan.exports[0]?.note.fields).toEqual({
    Answer: "<p>A</p>",
    Question: "<p>Q</p>",
  });
});

test("given a vault-only block outside the selected root when planned then it stays in the vault", async () => {
  // given
  const path = "outside/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  respondWithDecks({ Default: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports).toEqual([]);
  expect(await readContent(path, vault)).not.toContain('"id"');
});

test("given a block with an id but no record when planned then it enrolls without an export", async () => {
  // given
  const noteId = 201;
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({
    "manual/Q-201.md": `${formBlock("Q", "A", noteId)}\n`,
  });
  respondWithDecks({
    manual: [basicAnkiNote(noteId, 100, "Q", "A")],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.enrollments).toHaveLength(1);
  expect(plan.exports).toEqual([]);
});

test("given a block whose Anki note is gone when planned then it still deletes the file", async () => {
  // given
  const noteId = 202;
  const path = "manual/Q-202.md";
  const record = syncedCleanRecord({
    deck: "manual",
    hash: await computeContentHash("Q", "A", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "manual",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", noteId)}\n` });
  respondWithDecks({ manual: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.vaultDeletions).toEqual([{ noteId, path }]);
  expect(plan.exports).toEqual([]);
});
