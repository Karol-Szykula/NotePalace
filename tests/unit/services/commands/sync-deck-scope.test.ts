/**
 * @jest-environment jsdom
 *
 * A sync can be limited to one Anki deck: imports come only from that deck,
 * subdecks follow it, and notes outside it stay untouched.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { planBlockIdFills } from "src/services/commands/sync/fill";
import { planSync } from "src/services/commands/sync/plan";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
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

test("given an Anki deck when planned then only that deck imports", async () => {
  // given
  const settings = createSettings({ deckName: "Alpha" });
  const vault = vaultWith({});
  respondWithDecks({
    Alpha: [basicAnkiNote(101, 100, "Alpha front", "A")],
    Beta: [basicAnkiNote(102, 100, "Beta front", "B")],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.imports.map((item) => item.noteId)).toEqual([101]);
});

test("given a scoped deck when a note below its folder changes then it pushes to that deck", async () => {
  // given
  const noteId = 108;
  const front = "Q";
  const back = "A";
  const path = "Alpha/Beta/Q-108.md";
  const record = syncedCleanRecord({
    deck: "Alpha::Beta",
    hash: await computeContentHash("Old", back, "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({ [path]: `${formBlock(front, back, noteId)}\n` });
  respondWithDecks({
    "Alpha::Beta": [basicAnkiNote(noteId, 100, "Old", back)],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.pushes).toHaveLength(1);
  expect(plan.pushes[0]?.note.deckName).toBe("Alpha::Beta");
});

test("given a subdeck of the selected deck when planned then it imports", async () => {
  // given
  const settings = createSettings({ deckName: "Alpha" });
  const vault = vaultWith({});
  respondWithDecks({
    Alpha: [],
    "Alpha::Child": [basicAnkiNote(103, 100, "Child front", "C")],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.imports.map((item) => item.noteId)).toEqual([103]);
});

test("given a missing deck with no vault notes when planned then the sync is a no-op", async () => {
  // given
  const settings = createSettings({ deckName: "Missing" });
  const vault = vaultWith({});
  respondWithDecks({ Alpha: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports).toEqual([]);
  expect(plan.report.decks).toEqual([]);
});

test("given a tracked note in another deck when planned then it is left alone", async () => {
  // given
  const noteId = 102;
  const front = "Beta front";
  const back = "B";
  const path = "Alpha/Q-102.md";
  const record = syncedCleanRecord({
    deck: "Beta",
    hash: await computeContentHash(front, back, "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({ [path]: `${formBlock(front, back, noteId)}\n` });
  respondWithDecks({
    Alpha: [],
    Beta: [basicAnkiNote(noteId, 100, front, back)],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.pushes).toEqual([]);
  expect(plan.conflicts).toEqual([]);
  expect(plan.vaultDeletions).toEqual([]);
  expect(plan.noteDeletions).toEqual([]);
  expect(settings.noteLifecycle[noteId]).toBeDefined();
});

test("given a missing note whose lastDeck is outside the scope when planned then it is not deleted", async () => {
  // given
  const noteId = 103;
  const front = "Gone";
  const path = "Alpha/Q-103.md";
  const record = syncedCleanRecord({
    deck: "Beta",
    hash: await computeContentHash(front, "A", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({ [path]: `${formBlock(front, "A", noteId)}\n` });
  respondWithDecks({ Alpha: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.vaultDeletions).toEqual([]);
  expect(plan.noteDeletions).toEqual([]);
  expect(settings.noteLifecycle[noteId]).toBeDefined();
});

test("given a live note outside the deck when planned then its record is left alone", async () => {
  // given
  const noteId = 105;
  const record = syncedCleanRecord({
    deck: "Beta",
    hash: await computeContentHash("Live", "B", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({});
  respondWithDecks({
    Alpha: [],
    Beta: [basicAnkiNote(noteId, 100, "Live", "B")],
  });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.vaultDeletions).toEqual([]);
  expect(plan.noteDeletions).toEqual([]);
  expect(settings.noteLifecycle[noteId]).toBeDefined();
});

test("given a missing note whose lastDeck is selected when planned then it is deleted", async () => {
  // given
  const noteId = 107;
  const front = "Delete me";
  const path = "Alpha/Q-107.md";
  const record = syncedCleanRecord({
    deck: "Alpha",
    hash: await computeContentHash(front, "A", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({ [path]: `${formBlock(front, "A", noteId)}\n` });
  respondWithDecks({ Alpha: [] });

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.vaultDeletions.map((item) => item.noteId)).toEqual([noteId]);
});

test("given a record outside the deck when ids are filled then the block keeps no id", async () => {
  // given
  const front = "Fill";
  const record = syncedCleanRecord({
    deck: "Beta",
    hash: await computeContentHash(front, "A", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Alpha",
    noteLifecycle: { 104: record },
  });
  const vault = vaultWith({
    "Alpha/Q-104.md": `${formBlock(front, "A", null)}\n`,
  });

  // when
  const fills = await planBlockIdFills(vault, settings, jsonEngine);

  // then
  expect(fills).toEqual([]);
});

test("given a record inside the deck when ids are filled then the block gets its id", async () => {
  // given
  const front = "Fill";
  const noteId = 104;
  const record = syncedCleanRecord({
    deck: "Beta",
    hash: await computeContentHash(front, "A", "math", "Basic"),
    mediaHash: "",
    mod: 100,
  });
  const settings = createSettings({
    deckName: "Beta",
    noteLifecycle: { [noteId]: record },
  });
  const vault = vaultWith({
    "Beta/Q-104.md": `${formBlock(front, "A", null)}\n`,
  });

  // when
  const fills = await planBlockIdFills(vault, settings, jsonEngine);

  // then
  expect(fills).toHaveLength(1);
  expect(fills[0]?.assignments).toEqual([expect.objectContaining({ noteId })]);
});
