import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync";
import { applyTotalFor } from "src/services/commands/sync/decisions";
import {
  applySyncRun,
  type SyncApplyResult,
} from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { discoverModel } from "src/services/notes/fields";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import { describeError } from "src/utils";
import { AnkiConnectMock } from "../../mocks/anki-connect";
import { required } from "../../helpers/required";
import {
  basicAnkiNote,
  exoticAnkiNote,
  formBlock,
  respondWithDecks,
  syncedSettings,
} from "../../helpers/sync-fixtures";
import { vaultWith } from "../../helpers/vault-with";
import { longConflictTitle } from "./sync-flow";

const conflictId = 101;
const pushId = 102;
const importId = 103;
const deletionId = 104;
const exoticId = 1_111_111_111_111;

export interface PreparedReview {
  readonly mappingModels: readonly SyncMappingModel[];
  readonly plan: SyncPlan;
}

export interface StoppedRun {
  readonly result: SyncApplyResult;
  readonly total: number;
}

const reviews = new Map<string, PreparedReview>();
const doneRuns = new Map<string, SyncApplyResult>();
const stoppedRuns = new Map<string, StoppedRun>();
const failures = new Map<string, string>();

function buildVault(): Vault {
  return vaultWith({
    "Languages/Conflict-101.md": `${formBlock(longConflictTitle, "A", conflictId)}\n`,
    "Languages/Deletion-104.md": `${formBlock("Old question", "Old answer", deletionId)}\n`,
    "Languages/Push-102.md": `${formBlock("Vault newer", "A", pushId)}\n`,
  });
}

function buildSettings(): Promise<ISettings> {
  return syncedSettings({
    [conflictId]: { back: "A", front: "Q", mod: 100 },
    [deletionId]: { back: "Old answer", front: "Old question", mod: 100 },
    [pushId]: { back: "A", front: "Old", mod: 100 },
  });
}

function respond(): void {
  respondWithDecks({
    Languages: [
      basicAnkiNote(conflictId, 200, "Q2", "A2"),
      basicAnkiNote(importId, 150, "Imported question", "Imported answer"),
      basicAnkiNote(pushId, 100, "Old", "A"),
      exoticAnkiNote(exoticId),
    ],
  });
}

function freshAnki(): void {
  AnkiConnectMock.install();
  AnkiConnectMock.reset();
}

function scopeFor(
  vault: Vault,
  settings: ISettings,
): {
  anki: Anki;
  settings: ISettings;
  vault: Vault;
  yaml: typeof obsidianYamlEngine;
} {
  return { anki: new Anki(), settings, vault, yaml: obsidianYamlEngine };
}

interface PreparedPlan {
  readonly plan: SyncPlan;
  readonly settings: ISettings;
  readonly vault: Vault;
}

async function preparedPlan(): Promise<PreparedPlan> {
  freshAnki();
  const vault = buildVault();
  const settings = await buildSettings();
  respond();
  const plan = await planSync(new Anki(), vault, settings, obsidianYamlEngine);
  return { plan, settings, vault };
}

export function resetPreparedState(): void {
  reviews.clear();
  doneRuns.clear();
  stoppedRuns.clear();
  failures.clear();
}

export function requiredReview(storyId: string): PreparedReview {
  return required(reviews.get(storyId), `the review for ${storyId}`);
}

export function requiredDone(storyId: string): SyncApplyResult {
  return required(doneRuns.get(storyId), `the applied run for ${storyId}`);
}

export function requiredStopped(storyId: string): StoppedRun {
  return required(stoppedRuns.get(storyId), `the stopped run for ${storyId}`);
}

export function requiredFailure(storyId: string): string {
  return required(failures.get(storyId), `the failure reason for ${storyId}`);
}

export async function prepareReview(storyId: string): Promise<void> {
  const { plan } = await preparedPlan();
  const anki = new Anki();
  const mappingModels = await Promise.all(
    plan.blockedModels.map(async (blocked) => {
      const discovered = await discoverModel(anki, blocked.modelName);
      return {
        count: blocked.count,
        fields: discovered.fields,
        id: blocked.modelName,
        modelName: blocked.modelName,
        sampleValues: discovered.sampleValues,
      };
    }),
  );
  reviews.set(storyId, { mappingModels, plan });
}

export async function prepareDone(storyId: string): Promise<void> {
  const { plan, settings, vault } = await preparedPlan();
  const result = await applySyncRun(scopeFor(vault, settings), plan, {
    decisions: {},
    isDeletionConfirmed: true,
  });
  doneRuns.set(storyId, result);
}

export async function prepareStopped(storyId: string): Promise<void> {
  const { plan, settings, vault } = await preparedPlan();
  const controller = new AbortController();
  const result = await applySyncRun(scopeFor(vault, settings), plan, {
    control: {
      onProgress: (progress) => {
        if (progress.applied >= 1) {
          controller.abort();
        }
      },
      signal: controller.signal,
    },
    decisions: {},
    isDeletionConfirmed: true,
  });
  if (!result.isStopped) {
    throw new Error("the apply finished instead of stopping");
  }
  stoppedRuns.set(storyId, {
    result,
    total: applyTotalFor(plan, {}, true),
  });
}

export async function prepareFailure(storyId: string): Promise<void> {
  freshAnki();
  const vault = buildVault();
  const settings = await buildSettings();
  AnkiConnectMock.setConnectionDown(true);
  try {
    await planSync(new Anki(), vault, settings, obsidianYamlEngine);
  } catch (error) {
    failures.set(storyId, describeError(error));
    return;
  } finally {
    AnkiConnectMock.setConnectionDown(false);
  }
  throw new Error("the scan answered, but the failure story needs it to fail");
}
