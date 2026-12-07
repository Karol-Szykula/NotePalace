import type { ConflictDecisions } from "src/entities/conflict-choice";
import type { SyncPlan } from "./contract";

export function hasDestructiveActions(plan: SyncPlan): boolean {
  return plan.vaultDeletions.length > 0 || plan.noteDeletions.length > 0;
}

export function pendingDecisionCount(
  plan: SyncPlan,
  decisions: ConflictDecisions,
  unconfirmedDestructive: number,
): number {
  const undecided = plan.conflicts.filter(
    (conflict) => decisions[conflict.note.noteId] === undefined,
  ).length;
  return undecided + unconfirmedDestructive;
}

export function applyTotalFor(
  plan: SyncPlan,
  decisions: ConflictDecisions,
  isDeletionConfirmed: boolean,
): number {
  const chosenConflicts = plan.conflicts.filter((conflict) => {
    const choice = decisions[conflict.note.noteId];
    return choice !== undefined && choice !== "skip";
  }).length;
  const destructive = isDeletionConfirmed
    ? plan.vaultDeletions.length + plan.noteDeletions.length
    : 0;
  return (
    plan.imports.length +
    plan.exports.length +
    plan.pushes.length +
    plan.enrollments.length +
    chosenConflicts +
    destructive
  );
}
