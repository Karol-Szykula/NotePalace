import type { TFile, Vault } from "obsidian";
import { t } from "src/i18n";
import type { DeckImportSnapshot, ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { collectVaultNoteIndex } from "src/services/vault/vault";
import { deckNameIndex } from "src/services/vault/paths";
import { mediaNameAllocator } from "src/services/commands/push";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import {
  planAnkiDeletions,
  type PlannedDeletions,
} from "src/services/commands/sync/deletions";
import {
  planBlockIdFills,
  type BlockIdFill,
} from "src/services/commands/sync/fill";
import {
  planDeck,
  type DeckPlan,
  type PlannedDeck,
} from "src/services/commands/sync/plan-deck";
import type {
  PlannedEnrollment,
  SyncScope,
} from "src/services/commands/sync/scan";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";

interface PlannedOperations {
  decks: PlannedDeck[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  liveIds: Set<number>;
  purgedFromMissing: number;
}

function requireSnapshots(settings: ISettings): DeckImportSnapshot[] {
  const snapshots = Object.values(settings.deckImportSnapshots);
  if (snapshots.length === 0) {
    throw new Error(t("notice.noImportYet"));
  }
  return snapshots;
}

function contentReaderFor(vault: Vault, fills: readonly BlockIdFill[]) {
  const filled = new Map(fills.map((fill) => [fill.path, fill.preview]));
  return async (file: TFile): Promise<string> =>
    filled.get(file.path) ?? (await vault.read(file));
}

async function createScope(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine,
  blockIdFills: readonly BlockIdFill[],
): Promise<SyncScope> {
  const contentReader = contentReaderFor(vault, blockIdFills);
  return {
    anki,
    contentReader,
    deckIndex: deckNameIndex(await anki.getDeckNames()),
    index: await collectVaultNoteIndex(vault, contentReader),
    mediaAllocator: mediaNameAllocator(),
    settings,
    vault,
    yaml,
  };
}

function emptyOperations(): PlannedOperations {
  return {
    decks: [],
    enrollments: [],
    forgets: [],
    liveIds: new Set<number>(),
    purgedFromMissing: 0,
  };
}

function addDeckPlan(operations: PlannedOperations, plan: DeckPlan): void {
  for (const noteId of plan.liveIds) {
    operations.liveIds.add(noteId);
  }
  operations.decks.push(plan.planned);
  operations.enrollments.push(...plan.enrollments);
  operations.forgets.push(...plan.forgets);
  operations.purgedFromMissing += plan.purged;
}

async function planDecks(
  scope: SyncScope,
  snapshots: readonly DeckImportSnapshot[],
): Promise<PlannedOperations> {
  const operations = emptyOperations();
  for (const snapshot of snapshots) {
    addDeckPlan(operations, await planDeck(scope, snapshot));
  }
  return operations;
}

function reportFor(
  operations: PlannedOperations,
  deletions: PlannedDeletions,
): SyncReport {
  return {
    decks: operations.decks.map((deck) => deck.report),
    deleted: deletions.deletions.filter((item) => item.path !== null).length,
    enrolled: operations.enrollments.length,
    purgedRecords: deletions.purgedRecords + operations.purgedFromMissing,
  };
}

export async function planSync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<SyncPlan> {
  const snapshots = requireSnapshots(settings);
  const blockIdFills = await planBlockIdFills(vault, settings, yaml);
  const scope = await createScope(anki, vault, settings, yaml, blockIdFills);
  const operations = await planDecks(scope, snapshots);
  const deletions = await planAnkiDeletions(
    scope,
    operations.liveIds,
    new Set(operations.forgets),
  );
  return {
    blockIdFills,
    decks: operations.decks,
    deletions: deletions.deletions,
    enrollments: operations.enrollments,
    forgets: operations.forgets,
    report: reportFor(operations, deletions),
  };
}
