/**
 * @jest-environment jsdom
 *
 * Applying an export creates the deck and the note, writes the new id and the
 * ledger record, and a second sync sees the note as clean.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { Anki } from "src/services/anki/anki";
import { executeSync } from "src/services/commands/sync";
import { applySync, applySyncRun } from "src/services/commands/sync/apply";
import { planSync } from "src/services/commands/sync/plan";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  formBlock,
  mutatingRequests,
  respondWithDecks,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

async function readContent(path: string, vault: ReturnType<typeof vaultWith>) {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`${path} is missing`);
  }
  return await vault.read(file);
}

test("given a vault-only block when applied then Anki gets the note and the block its id", async () => {
  // given
  const path = "manual/export/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  const decks: Record<string, AnkiNoteInfo[]> = { Default: [] };
  respondWithDecks(decks);
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // when
  const report = await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );

  // then
  const noteId = plan.exports[0]?.note.noteId ?? -1;
  expect(noteId).toBeGreaterThan(0);
  expect(mutatingRequests()).toEqual(["createDeck", "addNotes"]);
  expect(mutatingRequests()).not.toContain("deleteDecks");
  expect(decks["Default"]).toEqual([]);
  expect(settings.noteLifecycle[noteId]).toMatchObject({
    lastDeck: "manual::export",
  });
  expect(await readContent(path, vault)).toContain(`"id":${noteId}`);
  expect(report.decks[0]).toMatchObject({
    deckName: "manual::export",
    exported: 1,
  });
});

test("given an empty Anki when executeSync runs then the note and the ledger land", async () => {
  // given
  const path = "manual/export/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  const decks: Record<string, AnkiNoteInfo[]> = { Default: [] };
  respondWithDecks(decks);

  // when
  const report = await executeSync(new Anki(), vault, settings, jsonEngine);

  // then
  const noteId = Object.keys(settings.noteLifecycle).map(Number)[0];
  if (noteId === undefined) {
    throw new Error("the export wrote no ledger record");
  }
  expect(decks["manual::export"]).toHaveLength(1);
  expect(settings.noteLifecycle[noteId]).toMatchObject({
    lastDeck: "manual::export",
  });
  expect(await readContent(path, vault)).toContain(`"id":${noteId}`);
  expect(report.decks[0]).toMatchObject({
    deckName: "manual::export",
    exported: 1,
  });
});

test("given two exports into the same deck when applied then the deck is created once", async () => {
  // given
  const paths = ["manual/A.md", "manual/B.md"];
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({
    [paths[0] ?? ""]: `${formBlock("A", "First", null)}\n`,
    [paths[1] ?? ""]: `${formBlock("B", "Second", null)}\n`,
  });
  const decks: Record<string, AnkiNoteInfo[]> = { Default: [] };
  respondWithDecks(decks);
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // when
  await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );

  // then
  expect(
    mutatingRequests().filter((action) => action === "createDeck"),
  ).toHaveLength(1);
  expect(
    mutatingRequests().filter((action) => action === "addNotes"),
  ).toHaveLength(2);
  expect(decks["manual"]).toHaveLength(2);
});

test("given an applied export when planned again then the note is clean and not duplicated", async () => {
  // given
  const path = "manual/export/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  const decks: Record<string, AnkiNoteInfo[]> = { Default: [] };
  respondWithDecks(decks);
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );

  // when
  const second = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(decks["manual::export"]).toHaveLength(1);
  expect(second.exports).toEqual([]);
  expect(second.report.decks[0]).toMatchObject({
    exported: 0,
    upToDate: 1,
  });
});

test("given a missing selected deck with a vault-only block when planned then the export names that deck", async () => {
  // given
  const path = "Missing/Q.md";
  const settings = createSettings({ deckName: "Missing" });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", null)}\n` });
  const decks: Record<string, AnkiNoteInfo[]> = { Default: [] };
  respondWithDecks(decks);

  // when
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );

  // then
  expect(plan.exports[0]?.note.deckName).toBe("Missing");
  expect(mutatingRequests()).toContain("createDeck");
  expect(decks["Missing"]).toHaveLength(1);
});

test("given a block with media when applied then the image lands in Anki and the next sync is clean", async () => {
  // given
  const imageName = "image.png";
  const bytes = new Uint8Array([1, 2, 3]).buffer;
  const path = "manual/Q.md";
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({
    [path]: `${formBlock(`![[${imageName}]]`, "A", null)}\n`,
  });
  await vault.createBinary(`manual/attachments/${imageName}`, bytes);
  respondWithDecks(
    { Default: [] },
    { [imageName]: Buffer.from(new Uint8Array(bytes)).toString("base64") },
  );
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);

  // when
  await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );
  const second = await planSync(new Anki(), vault, settings, jsonEngine);

  // then
  expect(plan.exports[0]?.note.fields["Front"]).toContain(
    `<img src="${imageName}">`,
  );
  expect(mutatingRequests()).toContain("storeMediaFile");
  expect(second.report.decks[0]).toMatchObject({
    exported: 0,
    upToDate: 1,
  });
});

test("given two exports when the run stops after the first then only one block gets an id", async () => {
  // given
  const paths = ["manual/One.md", "manual/Two.md"];
  const settings = createSettings({ deckName: "manual" });
  const vault = vaultWith({
    [paths[0] ?? ""]: `${formBlock("One", "A", null)}\n`,
    [paths[1] ?? ""]: `${formBlock("Two", "B", null)}\n`,
  });
  respondWithDecks({ Default: [] });
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  const controller = new AbortController();

  // when
  const result = await applySyncRun(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
    {
      control: {
        onProgress: (progress) => {
          if (progress.applied === 1) {
            controller.abort();
          }
        },
        signal: controller.signal,
      },
      decisions: {},
      isDeletionConfirmed: true,
    },
  );

  // then
  const contents = await Promise.all(
    paths.map((path) => readContent(path, vault)),
  );
  expect(plan.exports).toHaveLength(2);
  expect(result.applied.exports).toHaveLength(1);
  expect(result.isStopped).toBe(true);
  expect(contents.filter((content) => /"id":\d+/.test(content))).toHaveLength(
    1,
  );
});
