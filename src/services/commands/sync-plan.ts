import type { TFile, Vault } from "obsidian";
import { t } from "src/i18n";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { collectVaultNoteIndex } from "src/services/vault/vault";
import { deckNameIndex } from "src/services/vault/paths";
import { mediaNameAllocator } from "src/services/commands/push";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import {
  applyAnkiDeletions,
  applyBlockIdFills,
  planAnkiDeletions,
  planBlockIdFills,
  type BlockIdFill,
  type PlannedDeletion,
} from "src/services/commands/sync-apply";
import {
  applyDeck,
  planDeck,
  type PlannedDeck,
} from "src/services/commands/sync-deck";
import type {
  PlannedEnrollment,
  SyncScope,
} from "src/services/commands/sync-scan";
import type { SyncReport } from "src/services/commands/sync-report";

export interface SyncPlan {
  blockIdFills: BlockIdFill[];
  decks: PlannedDeck[];
  deletions: PlannedDeletion[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  report: SyncReport;
}

export async function planSync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<SyncPlan> {
  const snapshots = Object.values(settings.deckImportSnapshots);
  if (snapshots.length === 0) {
    throw new Error(t("notice.noImportYet"));
  }
  const blockIdFills = await planBlockIdFills(vault, settings, yaml);
  const filled = new Map(blockIdFills.map((fill) => [fill.path, fill.content]));
  const contentReader = async (file: TFile): Promise<string> =>
    filled.get(file.path) ?? vault.read(file);
  const scope: SyncScope = {
    anki,
    contentReader,
    deckIndex: deckNameIndex(await anki.getDeckNames()),
    index: await collectVaultNoteIndex(vault, contentReader),
    mediaAllocator: mediaNameAllocator(),
    settings,
    vault,
    yaml,
  };
  const liveIds = new Set<number>();
  const decks: PlannedDeck[] = [];
  const enrollments: PlannedEnrollment[] = [];
  const forgets: number[] = [];
  let purgedFromMissing = 0;
  for (const snapshot of snapshots) {
    const plan = await planDeck(scope, snapshot);
    for (const noteId of plan.liveIds) {
      liveIds.add(noteId);
    }
    decks.push(plan.planned);
    enrollments.push(...plan.enrollments);
    forgets.push(...plan.forgets);
    purgedFromMissing += plan.purged;
  }
  const deletions = await planAnkiDeletions(scope, liveIds, new Set(forgets));
  const report: SyncReport = {
    decks: decks.map((deck) => deck.report),
    deleted: deletions.deletions.filter((item) => item.path !== null).length,
    enrolled: enrollments.length,
    purgedRecords: deletions.purgedRecords + purgedFromMissing,
  };
  return {
    blockIdFills,
    decks,
    deletions: deletions.deletions,
    enrollments,
    forgets,
    report,
  };
}

export async function applySync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine,
  plan: SyncPlan,
): Promise<SyncReport> {
  await applyBlockIdFills(vault, plan.blockIdFills);
  for (const enrollment of plan.enrollments) {
    settings.noteLifecycle[enrollment.noteId] = enrollment.record;
  }
  for (const deck of plan.decks) {
    await applyDeck({ anki, settings, vault, yaml }, deck);
  }
  await applyAnkiDeletions(vault, yaml, plan.deletions, plan.forgets, settings);
  return plan.report;
}
