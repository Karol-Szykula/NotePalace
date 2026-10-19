import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import type { YamlEngine } from "src/services/yaml-engine";
import { applyAnkiDeletions } from "src/services/commands/sync/deletions";
import { applyBlockIdFills } from "src/services/commands/sync/fill";
import {
  applyDeck,
  type DeckApplyScope,
} from "src/services/commands/sync/apply-deck";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedEnrollment } from "src/services/commands/sync/scan";
import type { SyncReport } from "src/services/commands/sync/report";

function applyEnrollments(
  settings: ISettings,
  enrollments: readonly PlannedEnrollment[],
): void {
  for (const enrollment of enrollments) {
    settings.noteLifecycle[enrollment.noteId] = enrollment.record;
  }
}

async function applyDecks(
  scope: DeckApplyScope,
  decks: SyncPlan["decks"],
): Promise<void> {
  for (const deck of decks) {
    await applyDeck(scope, deck);
  }
}

export async function applySync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine,
  plan: SyncPlan,
): Promise<SyncReport> {
  await applyBlockIdFills(vault, plan.blockIdFills, yaml);
  applyEnrollments(settings, plan.enrollments);
  await applyDecks({ anki, settings, vault, yaml }, plan.decks);
  const deleted = await applyAnkiDeletions(
    { settings, vault, yaml },
    plan.deletions,
    plan.forgets,
  );
  return { ...plan.report, deleted };
}
