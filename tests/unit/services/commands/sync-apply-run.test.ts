/**
 * @jest-environment jsdom
 *
 * A run reports every applied note and stops between notes without writing the
 * remainder of the plan.
 */
import "obsidian-test-mocks/jest-setup";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { Anki } from "src/services/anki/anki";
import { applySyncRun } from "src/services/commands/sync/apply";
import { planSync } from "src/services/commands/sync/plan";
import type { SyncApplyProgress } from "src/services/commands/sync/apply-control";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PushedNote } from "src/services/commands/push";
import {
  emptyDeckReport,
  type SyncReport,
} from "src/services/commands/sync/report";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  respondWithDecks,
  syncedSettings,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

const firstPath = "Languages/Q-101.md";
const secondPath = "Languages/Q2-102.md";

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

function pushedNote(noteId: number, front: string): PushedNote {
  return {
    file: `Languages/${front}.md`,
    hash: `hash-${String(noteId)}`,
    mediaHash: "",
    note: new CustomMappedNote({
      deckName: "Languages",
      fields: { Front: front },
      modelName: "Basic",
      noteId,
      reversed: false,
    }),
    source: basicAnkiNote(noteId, 100, front, "A"),
  };
}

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

function pushPlan(): SyncPlan {
  return {
    ...emptyPlan(),
    pushes: [pushedNote(101, "Bonjour"), pushedNote(102, "Merci")],
    report: {
      ...emptyReport,
      decks: [{ ...emptyDeckReport("Languages"), pushed: 2 }],
    },
  };
}

async function importPlan() {
  const vault = vaultWith({});
  const settings = createSettings({});
  respondWithDecks({
    Languages: [
      basicAnkiNote(101, 100, "Q", "A"),
      basicAnkiNote(102, 100, "Q2", "A2"),
    ],
  });
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  return { plan, settings, vault };
}

beforeEach(() => {
  AnkiConnectMock.reset();
});

test("given two imports when applied then progress advances and both files land", async () => {
  // given
  const { plan, settings, vault } = await importPlan();
  const progress: SyncApplyProgress[] = [];
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  const result = await applySyncRun(scope, plan, {
    control: { onProgress: (item) => progress.push(item) },
    decisions: {},
    isDeletionConfirmed: true,
  });

  // then
  expect(progress.map((item) => item.applied)).toEqual([1, 2]);
  expect(result.isStopped).toBe(false);
  expect(result.applied.imports).toHaveLength(2);
  expect(vault.getAbstractFileByPath(firstPath)).not.toBeNull();
  expect(vault.getAbstractFileByPath(secondPath)).not.toBeNull();
});

test("given a stop after the first import when applied then the second file stays unwritten", async () => {
  // given
  const { plan, settings, vault } = await importPlan();
  const controller = new AbortController();
  const progress: SyncApplyProgress[] = [];
  const scope = { anki: new Anki(), settings, vault, yaml: jsonEngine };

  // when
  const result = await applySyncRun(scope, plan, {
    control: {
      onProgress: (item) => {
        progress.push(item);
        if (item.applied === 1) {
          controller.abort();
        }
      },
      signal: controller.signal,
    },
    decisions: {},
    isDeletionConfirmed: true,
  });

  // then
  expect(progress.map((item) => item.applied)).toEqual([1]);
  expect(result.isStopped).toBe(true);
  expect(result.applied.imports).toHaveLength(1);
  expect(vault.getAbstractFileByPath(firstPath)).not.toBeNull();
  expect(vault.getAbstractFileByPath(secondPath)).toBeNull();
});

test("given a stop after the first push when applied then only the first ledger record changes", async () => {
  // given
  const plan = pushPlan();
  const controller = new AbortController();
  const settings = await syncedSettings({});
  const scope = {
    anki: new Anki(),
    settings,
    vault: vaultWith({}),
    yaml: jsonEngine,
  };
  respondWithDecks({
    Languages: [
      basicAnkiNote(101, 200, "Bonjour", "A"),
      basicAnkiNote(102, 200, "Merci", "A"),
    ],
  });

  // when
  const result = await applySyncRun(scope, plan, {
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
  });

  // then
  expect(result.isStopped).toBe(true);
  expect(result.applied.pushes).toHaveLength(1);
  expect(settings.noteLifecycle[101]).toBeDefined();
  expect(settings.noteLifecycle[102]).toBeUndefined();
});
