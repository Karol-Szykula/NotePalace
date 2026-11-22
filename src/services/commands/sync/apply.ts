import type { ISettings } from "src/conf/settings";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import { applyAnkiDeletions } from "src/services/commands/sync/deletions";
import { applyImports } from "src/services/commands/sync/import";
import { applyBlockIdFills } from "src/services/commands/sync/fill";
import { applyPushes } from "src/services/commands/sync/decks";
import { applyConflictDecisions } from "src/services/commands/sync/conflicts";
import { hasDestructiveActions } from "src/services/commands/sync/decisions";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedEnrollment } from "src/services/commands/sync/scan";
import type { SyncApplyScope } from "src/services/commands/sync/scope";
import type { SyncReport } from "src/services/commands/sync/report";

export interface SyncApplyOptions {
  readonly decisions: ConflictDecisions;
  readonly isDeletionConfirmed: boolean;
}

const defaultSyncApplyOptions: SyncApplyOptions = {
  decisions: {},
  isDeletionConfirmed: true,
};

function assertDestructiveConfirmed(
  plan: SyncPlan,
  options: SyncApplyOptions,
): void {
  if (!options.isDeletionConfirmed && hasDestructiveActions(plan)) {
    throw new Error("the destructive actions are not confirmed");
  }
}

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

export async function applySync(
  scope: SyncApplyScope,
  plan: SyncPlan,
  options: SyncApplyOptions = defaultSyncApplyOptions,
): Promise<SyncReport> {
  assertDestructiveConfirmed(plan, options);
  await applyBlockIdFills(scope.vault, plan.blockIdFills, scope.yaml);
  await applyImports(scope, plan.imports);
  applyEnrollments(scope.settings, plan.enrollments);
  applyUntrackedMedia(scope.settings, plan.untrackedMedia);
  await applyPushes(scope, plan.pushes);
  await applyConflictDecisions(scope, plan.conflicts, options.decisions);
  const deleted = await applyAnkiDeletions(scope, plan.deletions, plan.forgets);
  return { ...plan.report, deleted };
}
