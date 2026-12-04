/**
 * @jest-environment jsdom
 *
 * A note Anki has and the vault does not becomes a file inside the deck folder:
 * the block carries the id, the model and the tags, the deck decides the folder,
 * and the baseline is written so the next run has nothing to do.
 */
import "obsidian-test-mocks/jest-setup";
import type { Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { executeSync } from "src/services/commands/sync";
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

const noteId = 101;

async function syncOnce(
  vault: ObsidianVault,
  settings: ReturnType<typeof createSettings>,
) {
  return await executeSync(new Anki(), vault, settings, jsonEngine);
}

function noteInLanguages() {
  return basicAnkiNote(noteId, 100, "Q", "A", ["math"]);
}

const contentlessTags = ["5.1", "CompTia", "Net+"];

function contentlessNote() {
  return {
    ...basicAnkiNote(noteId, 100, "", ""),
    tags: contentlessTags,
  };
}

test("given a note in Anki without a block when synced then the file is created", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [noteInLanguages()] });

  // when
  await syncOnce(vault, settings);

  // then
  const file = vault.getAbstractFileByPath("Languages/Q-101.md");
  expect(file).not.toBeNull();
  if (file === null) {
    throw new Error("expected the note file to exist");
  }
  const content = await vault.read(file as never);
  expect(content).toContain('"id":101');
  expect(content).toContain('"front":"Q"');
  expect(content).toContain('"model":"Basic"');
  expect(content).toContain('"tags":"math"');
});

test("given a note that was just created when synced again then nothing is written", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [noteInLanguages()] });
  await syncOnce(vault, settings);
  const create = jest.spyOn(vault, "create");
  const modify = jest.spyOn(vault, "modify");

  // when
  respondWithDecks({ Languages: [noteInLanguages()] });
  await syncOnce(vault, settings);

  // then
  expect(create).not.toHaveBeenCalled();
  expect(modify).not.toHaveBeenCalled();
});

test("given a created note when the run is reported then the deck counts it as created", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [noteInLanguages()] });

  // when
  const report = await syncOnce(vault, settings);

  // then
  expect(report.decks[0]?.created).toBe(1);
});

test("given a note whose model has no pack when synced then no file is created", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  const custom = {
    ...basicAnkiNote(noteId, 100, "Q", "A"),
    modelName: "My Model",
  };
  respondWithDecks({ Languages: [custom] });

  // when
  const report = await syncOnce(vault, settings);

  // then
  expect(vault.getAbstractFileByPath("Languages/Q-101.md")).toBeNull();
  expect(report.decks[0]?.skippedUnmapped).toBe(1);
});

test("given a contentless note with tags when synced then the file is created under the deck name with the tags", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [contentlessNote()] });

  // when
  const report = await syncOnce(vault, settings);

  // then
  expect(report.decks[0]?.created).toBe(1);
  const file = vault.getAbstractFileByPath("Languages/Languages-101.md");
  expect(file).not.toBeNull();
  if (file === null) {
    throw new Error("expected the contentless note file to exist");
  }
  const content = await vault.read(file as never);
  expect(content).toContain('"tags":"5.1 CompTia Net+"');
});

test("given a created contentless note when synced again then nothing is written", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({ Languages: [contentlessNote()] });
  await syncOnce(vault, settings);
  const create = jest.spyOn(vault, "create");
  const modify = jest.spyOn(vault, "modify");

  // when
  respondWithDecks({ Languages: [contentlessNote()] });
  await syncOnce(vault, settings);

  // then
  expect(create).not.toHaveBeenCalled();
  expect(modify).not.toHaveBeenCalled();
});

test("given a note with an image and a deck name when synced then the media lands under the deck folder", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({ deckName: "Notes" });
  const encoded = Buffer.from("image bytes").toString("base64");
  const note = {
    ...basicAnkiNote(noteId, 100),
    fields: {
      Back: { value: "<p>A</p>" },
      Front: { value: '<p>Q</p><img src="pic.png">' },
    },
  };
  respondWithDecks({ "Notes::Languages": [note] }, { "pic.png": encoded });

  // when
  await syncOnce(vault, settings);

  // then
  const file = vault.getAbstractFileByPath("Notes/Languages/Q-101.md");
  expect(file).not.toBeNull();
  const content = await vault.read(file as never);
  expect(content).toContain("![[Notes/Languages/attachments/pic.png]]");
  expect(
    vault.getAbstractFileByPath("Notes/Languages/attachments/pic.png"),
  ).not.toBeNull();
});

test("given a note that references an image when synced then the file links the imported copy", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  const encoded = Buffer.from("image bytes").toString("base64");
  const note = {
    ...basicAnkiNote(noteId, 100),
    fields: {
      Back: { value: "<p>A</p>" },
      Front: { value: '<p>Q</p><img src="pic.png">' },
    },
  };
  respondWithDecks({ Languages: [note] }, { "pic.png": encoded });

  // when
  await syncOnce(vault, settings);

  // then
  const file = vault.getAbstractFileByPath("Languages/Q-101.md");
  expect(file).not.toBeNull();
  const content = await vault.read(file as never);
  expect(content).toContain("![[Languages/attachments/pic.png]]");
  expect(
    vault.getAbstractFileByPath("Languages/attachments/pic.png"),
  ).not.toBeNull();
});

test("given an Anki field with a pre/code block when synced then the file is created", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({});
  const note = {
    ...basicAnkiNote(noteId, 100),
    fields: {
      Back: { value: "<pre>\n   <code>A</code></pre>" },
      Front: { value: "<p>Q</p>" },
    },
  };
  respondWithDecks({ Languages: [note] });

  // when
  await syncOnce(vault, settings);

  // then
  expect(vault.getAbstractFileByPath("Languages/Q-101.md")).not.toBeNull();
});

test("given a nested deck and a deck name when synced then the file lands under both", async () => {
  // given
  const vault = vaultWith({});
  const settings = createSettings({ deckName: "Notes" });
  respondWithDecks({ "Notes::Languages::Biology": [noteInLanguages()] });

  // when
  await syncOnce(vault, settings);

  // then
  expect(
    vault.getAbstractFileByPath("Notes/Languages/Biology/Q-101.md"),
  ).not.toBeNull();
});

test("given a file with the same name when synced then it is not overwritten", async () => {
  // given
  const existing = "my own notes\n";
  const vault = vaultWith({ "Languages/Q-101.md": existing });
  const settings = createSettings({});
  respondWithDecks({ Languages: [noteInLanguages()] });

  // when
  await syncOnce(vault, settings);

  // then
  const kept = vault.getAbstractFileByPath("Languages/Q-101.md");
  expect(await vault.read(kept as never)).toBe(existing);
  expect(vault.getAbstractFileByPath("Languages/Q-101-1.md")).not.toBeNull();
});
