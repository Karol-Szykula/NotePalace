/**
 * @jest-environment jsdom
 *
 * Apply turns the chosen conflict sides into writes and refuses a destructive
 * plan that the reader has not confirmed.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { applySync } from "src/services/commands/sync/apply";
import { planSync } from "src/services/commands/sync/plan";
import type { SyncReport } from "src/services/commands/sync/report";
import { Anki } from "src/services/anki/anki";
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
const filledReport: SyncReport = {
  decks: [],
  deleted: 1,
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
    report: filledReport,
    untrackedMedia: [],
    vaultDeletions: [],
  };
}

async function conflictPlan() {
  const vault = vaultWith({
    [path]: `${formBlock("Mine", "A", noteId)}\n`,
  });
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  respondWithDecks({
    Languages: [basicAnkiNote(noteId, 200, "Q2", "A2", ["math"])],
  });
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  return { plan, settings, vault };
}

beforeEach(() => {
  AnkiConnectMock.reset();
});

test("given a conflict when Pull is applied then the vault block and ledger take the Anki side", async () => {
  // given
  const { plan, settings, vault } = await conflictPlan();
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
  expect(content).toContain('"front":"Q2"');
  expect(content).toContain('"back":"A2"');
  expect(settings.noteLifecycle[noteId]?.lastMod).toBe(200);
  expect(settings.noteLifecycle[noteId]?.lastHash).not.toBe("pending");
});

test("given a conflict when Push is applied then Anki takes the vault side", async () => {
  // given
  const { plan, settings, vault } = await conflictPlan();
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  await applySync(scope, plan, {
    decisions: { [noteId]: "push" },
    isDeletionConfirmed: true,
  });

  // then
  expect(mutatingRequests()).toContain("updateNoteFields");
  expect(settings.noteLifecycle[noteId]?.lastHash).not.toBe("pending");
});

test("given a conflict when Skip is applied then neither side is written", async () => {
  // given
  const { plan, settings, vault } = await conflictPlan();
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };
  const before = settings.noteLifecycle[noteId]?.lastHash;

  // when
  await applySync(scope, plan, {
    decisions: { [noteId]: "skip" },
    isDeletionConfirmed: true,
  });

  // then
  expect(mutatingRequests()).toEqual([]);
  expect(settings.noteLifecycle[noteId]?.lastHash).toBe(before);
});

test("given an unconfirmed destructive plan when applied then it refuses before writing", async () => {
  // given
  const plan = {
    ...emptyPlan(),
    vaultDeletions: [{ noteId, path }],
  };
  respondWithDecks({});
  const scope = {
    anki: new Anki(),
    settings: await syncedSettings({}),
    vault: vaultWith({}),
    yaml: jsonEngine,
  };

  // when
  const apply = applySync(scope, plan, {
    decisions: {},
    isDeletionConfirmed: false,
  });

  // then
  await expect(apply).rejects.toThrow("not confirmed");
  expect(mutatingRequests()).toEqual([]);
});

test("given only forgotten records when the plan is unconfirmed then it refuses and keeps the ledger", async () => {
  // given
  const plan = {
    ...emptyPlan(),
    vaultDeletions: [{ noteId, path: null }],
  };
  respondWithDecks({});
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const scope = {
    anki: new Anki(),
    settings,
    vault: vaultWith({}),
    yaml: jsonEngine,
  };

  // when
  const apply = applySync(scope, plan, {
    decisions: {},
    isDeletionConfirmed: false,
  });

  // then
  await expect(apply).rejects.toThrow("not confirmed");
  expect(settings.noteLifecycle[noteId]).toBeDefined();
  expect(mutatingRequests()).toEqual([]);
});

test("given the compatibility options when a destructive plan is applied then the deletion runs", async () => {
  // given
  const plan = {
    ...emptyPlan(),
    vaultDeletions: [{ noteId, path }],
  };
  respondWithDecks({});
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const vault = vaultWith({ [path]: `${formBlock("Q", "A", noteId)}\n` });
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  const report = await applySync(scope, plan);

  // then
  expect(report.deleted).toBe(1);
  expect(settings.noteLifecycle[noteId]).toBeUndefined();
});

test("given a plan with an Anki note deletion when applied then it deletes the note and purges the record", async () => {
  // given
  const front = "Gone in Anki";
  const plan = {
    ...emptyPlan(),
    noteDeletions: [{ front, noteId }],
  };
  respondWithDecks({});
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const scope = {
    anki: new Anki(),
    settings,
    vault: vaultWith({}),
    yaml: jsonEngine,
  };

  // when
  const report = await applySync(scope, plan, {
    decisions: {},
    isDeletionConfirmed: true,
  });

  // then
  expect(report.deleted).toBe(1);
  expect(settings.noteLifecycle[noteId]).toBeUndefined();
  expect(mutatingRequests()).toEqual(["deleteNotes"]);
});

test("given only an Anki note deletion when the plan is unconfirmed then it refuses and keeps the ledger", async () => {
  // given
  const front = "Gone in Anki";
  const plan = {
    ...emptyPlan(),
    noteDeletions: [{ front, noteId }],
  };
  respondWithDecks({});
  const settings = await syncedSettings({
    [noteId]: { back: "A", front: "Q", mod: 100 },
  });
  const scope = {
    anki: new Anki(),
    settings,
    vault: vaultWith({}),
    yaml: jsonEngine,
  };

  // when
  const apply = applySync(scope, plan, {
    decisions: {},
    isDeletionConfirmed: false,
  });

  // then
  await expect(apply).rejects.toThrow("not confirmed");
  expect(settings.noteLifecycle[noteId]).toBeDefined();
  expect(mutatingRequests()).toEqual([]);
});
