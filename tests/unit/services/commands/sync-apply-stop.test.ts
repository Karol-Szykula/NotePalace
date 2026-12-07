/**
 * @jest-environment jsdom
 *
 * A stopped run keeps the notes it already applied and leaves the rest of the
 * plan untouched.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { applySyncRun } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  formBlock,
  mutatingRequests,
  respondWithDecks,
  syncedSettings,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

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

function emptyPlan(): SyncPlan {
  return {
    blockIdFills: [],
    blockedModels: [],
    conflicts: [],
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

beforeEach(() => {
  AnkiConnectMock.reset();
});

test("given a stop after the first enrollment when applied then only the first record lands", async () => {
  // given
  const firstNote = 301;
  const secondNote = 302;
  const firstRecord = syncedCleanRecord({
    deck: "Languages",
    hash: "first",
    mediaHash: "",
    mod: 100,
  });
  const secondRecord = syncedCleanRecord({
    deck: "Languages",
    hash: "second",
    mediaHash: "",
    mod: 100,
  });
  const plan: SyncPlan = {
    ...emptyPlan(),
    enrollments: [
      {
        front: "Bonjour",
        noteId: firstNote,
        path: null,
        record: firstRecord,
      },
      {
        front: "Merci",
        noteId: secondNote,
        path: null,
        record: secondRecord,
      },
    ],
  };
  const settings = await syncedSettings({});
  const controller = new AbortController();

  // when
  const result = await applySyncRun(
    { anki: new Anki(), settings, vault: vaultWith({}), yaml: jsonEngine },
    plan,
    {
      control: {
        onProgress: (item) => {
          if (item.applied === 1) {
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
  expect(result.isStopped).toBe(true);
  expect(result.applied.enrollments).toHaveLength(1);
  expect(settings.noteLifecycle[firstNote]).toBeDefined();
  expect(settings.noteLifecycle[secondNote]).toBeUndefined();
});

test("given a stop after the first deletion when applied then the second note and record stay", async () => {
  // given
  const firstNote = 201;
  const secondNote = 202;
  const firstFile = "Languages/First.md";
  const secondFile = "Languages/Second.md";
  const plan: SyncPlan = {
    ...emptyPlan(),
    vaultDeletions: [
      { noteId: firstNote, path: firstFile },
      { noteId: secondNote, path: secondFile },
    ],
  };
  const settings = await syncedSettings({
    [firstNote]: { back: "A", front: "Q", mod: 100 },
    [secondNote]: { back: "A", front: "Q", mod: 100 },
  });
  const vault = vaultWith({
    [firstFile]: `${formBlock("Q", "A", firstNote)}\n`,
    [secondFile]: `${formBlock("Q", "A", secondNote)}\n`,
  });
  const controller = new AbortController();
  const originalDelete = vault.delete.bind(vault);
  let deletes = 0;
  jest.spyOn(vault, "delete").mockImplementation(async (file) => {
    await originalDelete(file);
    deletes += 1;
    if (deletes === 1) {
      controller.abort();
    }
  });
  respondWithDecks({});

  // when
  const result = await applySyncRun(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
    {
      control: { signal: controller.signal },
      decisions: {},
      isDeletionConfirmed: true,
    },
  );

  // then
  expect(result.isStopped).toBe(true);
  expect(result.applied.vaultDeletions).toHaveLength(1);
  expect(vault.getAbstractFileByPath(firstFile)).toBeNull();
  expect(vault.getAbstractFileByPath(secondFile)).not.toBeNull();
  expect(settings.noteLifecycle[firstNote]).toBeUndefined();
  expect(settings.noteLifecycle[secondNote]).toBeDefined();
});

test("given a stop after the first Anki note deletion when applied then the second note and record stay", async () => {
  // given
  const firstNote = 201;
  const secondNote = 202;
  const plan: SyncPlan = {
    ...emptyPlan(),
    noteDeletions: [
      { front: "First", noteId: firstNote },
      { front: "Second", noteId: secondNote },
    ],
  };
  const settings = await syncedSettings({
    [firstNote]: { back: "A", front: "Q", mod: 100 },
    [secondNote]: { back: "A", front: "Q", mod: 100 },
  });
  const controller = new AbortController();
  const originalDeleteNotes = Anki.prototype.deleteNotes;
  let deletes = 0;
  const deleteNotes = jest
    .spyOn(Anki.prototype, "deleteNotes")
    .mockImplementation(async function (this: Anki, noteIds: number[]) {
      const result = await originalDeleteNotes.call(this, noteIds);
      deletes += 1;
      if (deletes === 1) {
        controller.abort();
      }
      return result;
    });
  respondWithDecks({});

  // when
  const result = await applySyncRun(
    { anki: new Anki(), settings, vault: vaultWith({}), yaml: jsonEngine },
    plan,
    {
      control: { signal: controller.signal },
      decisions: {},
      isDeletionConfirmed: true,
    },
  );

  // then
  expect(result.isStopped).toBe(true);
  expect(result.applied.noteDeletions).toHaveLength(1);
  expect(settings.noteLifecycle[firstNote]).toBeUndefined();
  expect(settings.noteLifecycle[secondNote]).toBeDefined();
  expect(mutatingRequests()).toEqual(["deleteNotes"]);
  deleteNotes.mockRestore();
});
