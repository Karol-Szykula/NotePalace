/**
 * @jest-environment jsdom
 *
 * A forced conflict choice carries the note's media with it: Pull writes the
 * Anki files into the vault, Push sends the vault files to Anki.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { encodeBase64 } from "src/entities/media";
import { Anki } from "src/services/anki/anki";
import { applySync } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  mutatingRequests,
  respondWithDecks,
  syncedSettings,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

const noteId = 101;
const path = "Languages/Q-101.md";
const imageName = "pic.png";
const imagePath = `Languages/attachments/${imageName}`;
const emptyReport: SyncReport = {
  decks: [],
  deleted: 0,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

function mediaPlan(blockFront: string, note: AnkiNoteInfo): SyncPlan {
  return {
    blockIdFills: [],
    blockedModels: [],
    conflicts: [
      {
        block: {
          back: "A",
          extra: {},
          front: blockFront,
          id: noteId,
          model: "Basic",
          tags: "math",
        },
        deckName: "Languages",
        file: path,
        note,
        status: "synced.diverged",
      },
    ],
    enrollments: [],
    exports: [],
    imports: [],
    noteDeletions: [],
    pushes: [],
    report: emptyReport,
    untrackedMedia: [],
    vaultDeletions: [],
  };
}

function ankiImageNote(): AnkiNoteInfo {
  return {
    ...basicAnkiNote(noteId, 200, "Q2", "A2", ["math"]),
    fields: {
      Back: { value: "<p>A2</p>" },
      Front: { value: `<p><img src="${imageName}"></p>` },
    },
  };
}

beforeEach(() => {
  AnkiConnectMock.reset();
});

test("given a conflict whose media lives in Anki when Pull is applied then the image lands in the vault", async () => {
  // given
  const imageBytes = new Uint8Array([1, 2, 3]).buffer;
  const note = ankiImageNote();
  const plan = mediaPlan("Q", note);
  respondWithDecks(
    { Languages: [note] },
    { [imageName]: encodeBase64(imageBytes) },
  );
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", noteId)}\n` });
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  await applySync(scope, plan, {
    decisions: { [noteId]: "pull" },
    isDeletionConfirmed: true,
  });

  // then
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error("the conflict file is gone");
  }
  const content = await vault.read(file);
  expect(content).toContain(`![[${imagePath}]]`);
  expect(vault.getAbstractFileByPath(imagePath)).not.toBe(null);
  expect(settings.noteLifecycle[noteId]?.lastMediaHash).not.toBe("");
});

test("given a conflict with media under a deck name when Pull is applied then the image lands under the deck folder", async () => {
  // given
  const imageBytes = new Uint8Array([1, 2, 3]).buffer;
  const note = ankiImageNote();
  const basePlan = mediaPlan("Q", note);
  const conflict = basePlan.conflicts[0];
  if (conflict === undefined) {
    throw new Error("the plan has no conflict");
  }
  const rootedPath = "Notes/Languages/Q-101.md";
  const plan: SyncPlan = {
    ...basePlan,
    conflicts: [
      { ...conflict, deckName: "Notes::Languages", file: rootedPath },
    ],
  };
  respondWithDecks(
    { "Notes::Languages": [note] },
    { [imageName]: encodeBase64(imageBytes) },
  );
  const vault = vaultWith({
    [rootedPath]: `${formBlock("Q", "A", noteId)}
`,
  });
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  settings.deckName = "Notes";
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  await applySync(scope, plan, {
    decisions: { [noteId]: "pull" },
    isDeletionConfirmed: true,
  });

  // then
  const file = vault.getAbstractFileByPath(rootedPath);
  if (!(file instanceof TFile)) {
    throw new Error("the conflict file is gone");
  }
  const content = await vault.read(file);
  expect(content).toContain("![[Notes/Languages/attachments/pic.png]]");
  expect(
    vault.getAbstractFileByPath("Notes/Languages/attachments/pic.png"),
  ).not.toBe(null);
});

test("given a conflict whose media lives in the vault when Push is applied then the image lands in Anki", async () => {
  // given
  const imageBytes = new Uint8Array([1, 2, 3]).buffer;
  const blockFront = `![[${imageName}]]`;
  const note = basicAnkiNote(noteId, 200, "Q2", "A2", ["math"]);
  const plan = mediaPlan(blockFront, note);
  respondWithDecks({ Languages: [note] });
  const vault = vaultWith({
    [path]: `${formBlock(blockFront, "A", noteId)}\n`,
  });
  await vault.createBinary(`Languages/${imageName}`, imageBytes);
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  await applySync(scope, plan, {
    decisions: { [noteId]: "push" },
    isDeletionConfirmed: true,
  });

  // then
  expect(mutatingRequests()).toEqual(
    expect.arrayContaining(["storeMediaFile", "updateNoteFields"]),
  );
});
