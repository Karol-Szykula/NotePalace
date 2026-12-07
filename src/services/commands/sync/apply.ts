import type { ISettings } from "src/conf/settings";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import type { ExportDraft, PushedNote } from "src/services/commands/push";
import { pushedNoteTitle } from "src/services/commands/push-title";
import {
  isStopRequested,
  type SyncApplyControl,
  type SyncApplyStepKind,
} from "src/services/commands/sync/apply-control";
import { applyConflictDecisions } from "src/services/commands/sync/conflicts";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { applyPushedNote } from "src/services/commands/sync/decks";
import {
  applyTotalFor,
  hasDestructiveActions,
} from "src/services/commands/sync/decisions";
import {
  applyDeletions,
  type PlannedNoteDeletion,
  type PlannedVaultDeletion,
} from "src/services/commands/sync/deletions";
import { applyBlockIdFills } from "src/services/commands/sync/fill";
import { applyExports } from "src/services/commands/sync/exports";
import {
  applyImports,
  type PlannedImport,
} from "src/services/commands/sync/import";
import type {
  PlannedConflict,
  PlannedEnrollment,
} from "src/services/commands/sync/scan";
import type { SyncApplyScope } from "src/services/commands/sync/scope";
import type { SyncReport } from "src/services/commands/sync/report";

export interface SyncApplyOptions {
  readonly control?: SyncApplyControl | undefined;
  readonly decisions: ConflictDecisions;
  readonly isDeletionConfirmed: boolean;
}

export interface SyncApplied {
  readonly enrollments: readonly PlannedEnrollment[];
  readonly exports: readonly ExportDraft[];
  readonly imports: readonly PlannedImport[];
  readonly noteDeletions: readonly PlannedNoteDeletion[];
  readonly pulls: readonly PlannedConflict[];
  readonly pushes: readonly PushedNote[];
  readonly vaultDeletions: readonly PlannedVaultDeletion[];
}

export interface SyncApplyResult {
  readonly applied: SyncApplied;
  readonly appliedCount: number;
  readonly isStopped: boolean;
  readonly report: SyncReport;
}

interface MutableApplied {
  enrollments: PlannedEnrollment[];
  exports: ExportDraft[];
  imports: PlannedImport[];
  noteDeletions: PlannedNoteDeletion[];
  pulls: PlannedConflict[];
  pushes: PushedNote[];
  vaultDeletions: PlannedVaultDeletion[];
}

interface RunState {
  readonly applied: MutableApplied;
  appliedCount: number;
  readonly control: SyncApplyControl | undefined;
  deleted: number;
  readonly total: number;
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

function applyEnrollment(
  settings: ISettings,
  enrollment: PlannedEnrollment,
): void {
  settings.noteLifecycle[enrollment.noteId] = enrollment.record;
}

function emptyApplied(): MutableApplied {
  return {
    enrollments: [],
    exports: [],
    imports: [],
    noteDeletions: [],
    pulls: [],
    pushes: [],
    vaultDeletions: [],
  };
}

function createRunState(plan: SyncPlan, options: SyncApplyOptions): RunState {
  return {
    applied: emptyApplied(),
    appliedCount: 0,
    control: options.control,
    deleted: 0,
    total: applyTotalFor(plan, options.decisions, options.isDeletionConfirmed),
  };
}

function step(state: RunState, kind: SyncApplyStepKind, current: string): void {
  state.appliedCount += 1;
  state.control?.onProgress?.({
    applied: state.appliedCount,
    current,
    kind,
    total: state.total,
  });
}

function resultFor(plan: SyncPlan, state: RunState): SyncApplyResult {
  return {
    applied: state.applied,
    appliedCount: state.appliedCount,
    isStopped:
      isStopRequested(state.control) && state.appliedCount < state.total,
    report: { ...plan.report, deleted: state.deleted },
  };
}

async function applyImportPhase(
  scope: SyncApplyScope,
  plan: SyncPlan,
  state: RunState,
): Promise<boolean> {
  await applyImports(scope, plan.imports, state.control?.signal, (item) => {
    state.applied.imports.push(item);
    step(state, "import", item.fields.front);
  });
  return isStopRequested(state.control);
}

async function applyExportPhase(
  scope: SyncApplyScope,
  plan: SyncPlan,
  state: RunState,
): Promise<boolean> {
  await applyExports(scope, plan.exports, state.control?.signal, (item) => {
    state.applied.exports.push(item);
    step(state, "export", item.front);
  });
  return isStopRequested(state.control);
}

function applyEnrollmentPhase(
  settings: ISettings,
  enrollments: readonly PlannedEnrollment[],
  state: RunState,
): boolean {
  for (const enrollment of enrollments) {
    if (isStopRequested(state.control)) {
      return true;
    }
    applyEnrollment(settings, enrollment);
    state.applied.enrollments.push(enrollment);
    step(state, "enroll", enrollment.front);
  }
  return false;
}

async function applyPushPhase(
  scope: SyncApplyScope,
  pushes: readonly PushedNote[],
  state: RunState,
): Promise<boolean> {
  for (const pushed of pushes) {
    if (isStopRequested(state.control)) {
      return true;
    }
    await applyPushedNote(scope, pushed);
    state.applied.pushes.push(pushed);
    step(state, "push", pushedNoteTitle(pushed));
  }
  return false;
}

async function applyConflictPhase(
  scope: SyncApplyScope,
  plan: SyncPlan,
  decisions: ConflictDecisions,
  state: RunState,
): Promise<boolean> {
  const conflicts = await applyConflictDecisions(
    scope,
    plan.conflicts,
    decisions,
    state.control?.signal,
  );
  for (const appliedConflict of conflicts) {
    if (appliedConflict.kind === "pull") {
      state.applied.pulls.push(appliedConflict.conflict);
    } else if (appliedConflict.pushed !== undefined) {
      state.applied.pushes.push(appliedConflict.pushed);
    }
    step(state, appliedConflict.kind, appliedConflict.conflict.block.front);
  }
  return isStopRequested(state.control);
}

async function applyDeletionPhase(
  scope: SyncApplyScope,
  plan: SyncPlan,
  state: RunState,
): Promise<void> {
  const result = await applyDeletions(
    scope,
    plan.vaultDeletions,
    plan.noteDeletions,
    state.control?.signal,
  );
  state.deleted = result.deleted;
  for (const deletion of result.vaultDeletions) {
    state.applied.vaultDeletions.push(deletion);
    step(
      state,
      deletion.path === null ? "forget" : "delete",
      deletion.path ?? String(deletion.noteId),
    );
  }
  for (const noteDeletion of result.noteDeletions) {
    state.applied.noteDeletions.push(noteDeletion);
    step(state, "delete", noteDeletion.front);
  }
}

export async function applySyncRun(
  scope: SyncApplyScope,
  plan: SyncPlan,
  options: SyncApplyOptions = defaultSyncApplyOptions,
): Promise<SyncApplyResult> {
  assertDestructiveConfirmed(plan, options);
  const state = createRunState(plan, options);
  if (isStopRequested(state.control)) {
    return resultFor(plan, state);
  }
  await applyBlockIdFills(
    scope.vault,
    plan.blockIdFills,
    scope.yaml,
    state.control?.signal,
  );
  if (isStopRequested(state.control)) {
    return resultFor(plan, state);
  }
  if (await applyImportPhase(scope, plan, state)) {
    return resultFor(plan, state);
  }
  if (await applyExportPhase(scope, plan, state)) {
    return resultFor(plan, state);
  }
  if (applyEnrollmentPhase(scope.settings, plan.enrollments, state)) {
    return resultFor(plan, state);
  }
  applyUntrackedMedia(scope.settings, plan.untrackedMedia);
  if (await applyPushPhase(scope, plan.pushes, state)) {
    return resultFor(plan, state);
  }
  if (await applyConflictPhase(scope, plan, options.decisions, state)) {
    return resultFor(plan, state);
  }
  await applyDeletionPhase(scope, plan, state);
  return resultFor(plan, state);
}

export async function applySync(
  scope: SyncApplyScope,
  plan: SyncPlan,
  options: SyncApplyOptions = defaultSyncApplyOptions,
): Promise<SyncReport> {
  return (await applySyncRun(scope, plan, options)).report;
}
