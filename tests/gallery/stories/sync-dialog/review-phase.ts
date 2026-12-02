import { useDeletionConfirmations } from "src/gui/sync-dialog/useDeletionConfirmations";
import { rowsForPlan } from "src/gui/sync-dialog/rows";
import type { SyncDialogPhase } from "src/gui/sync-dialog/SyncDialog";
import type { SyncPlan } from "src/services/commands/sync/contract";

export function useReviewPhase(
  plan: SyncPlan,
  onMapFields?: () => void,
): SyncDialogPhase {
  const confirmations = useDeletionConfirmations(plan);
  return {
    deletionConfirmations: confirmations.confirmations,
    isApplyDisabled: confirmations.unconfirmed > 0 || plan.conflicts.length > 0,
    kind: "review",
    missingDecisions: plan.conflicts.length,
    onApply: () => undefined,
    onMapFields,
    report: plan.report,
    rows: rowsForPlan(plan),
  };
}
