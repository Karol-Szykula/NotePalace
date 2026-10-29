import type { ISettings } from "src/conf/settings";
import { applyAnkiDeletions } from "src/services/commands/sync/deletions";
import { applyImports } from "src/services/commands/sync/import";
import { applyBlockIdFills } from "src/services/commands/sync/fill";
import { applyDeck } from "src/services/commands/sync/decks";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedEnrollment } from "src/services/commands/sync/scan";
import type { SyncApplyScope } from "src/services/commands/sync/scope";
import type { SyncReport } from "src/services/commands/sync/report";

function applyUntrackedMedia(
  settings: ISettings,
  untrackedMedia: readonly number[],
): void {
  for (const noteId of untrackedMedia) {
    const record = settings.noteLifecycle[noteId];
    if (record !== undefined) {
      record.lastMediaHash = "";
    }
  }
}

function applyEnrollments(
  settings: ISettings,
  enrollments: readonly PlannedEnrollment[],
): void {
  for (const enrollment of enrollments) {
    settings.noteLifecycle[enrollment.noteId] = enrollment.record;
  }
}

async function applyDecks(
  scope: SyncApplyScope,
  decks: SyncPlan["decks"],
): Promise<void> {
  for (const deck of decks) {
    await applyDeck(scope, deck);
  }
}

export async function applySync(
  scope: SyncApplyScope,
  plan: SyncPlan,
): Promise<SyncReport> {
  await applyBlockIdFills(scope.vault, plan.blockIdFills, scope.yaml);
  await applyImports(scope, plan.imports);
  applyEnrollments(scope.settings, plan.enrollments);
  applyUntrackedMedia(scope.settings, plan.untrackedMedia);
  await applyDecks(scope, plan.decks);
  const deleted = await applyAnkiDeletions(scope, plan.deletions, plan.forgets);
  return { ...plan.report, deleted };
}
