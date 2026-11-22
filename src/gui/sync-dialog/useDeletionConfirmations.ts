import { useCallback, useState } from "react";
import type {
  DeletionConfirmation,
  DeletionConfirmationKind,
} from "src/gui/sync-dialog/components/SyncDeletionConfirmation";
import type { SyncPlan } from "src/services/commands/sync/contract";

type DeletionState = Readonly<Record<DeletionConfirmationKind, boolean>>;

interface DeletionGroup {
  readonly count: number;
  readonly kind: DeletionConfirmationKind;
}

export interface DeletionConfirmations {
  readonly confirmations: readonly DeletionConfirmation[];
  readonly reset: () => void;
  readonly unconfirmed: number;
}

const emptyState: DeletionState = {
  delete: false,
  forgetAnkiGone: false,
  forgetVaultGone: false,
};

function groupsFor(plan: SyncPlan): readonly DeletionGroup[] {
  const groups: DeletionGroup[] = [
    {
      count: plan.deletions.filter((deletion) => deletion.path !== null).length,
      kind: "delete",
    },
    {
      count: plan.deletions.filter((deletion) => deletion.path === null).length,
      kind: "forgetAnkiGone",
    },
    { count: plan.forgets.length, kind: "forgetVaultGone" },
  ];
  return groups.filter((group) => group.count > 0);
}

export function useDeletionConfirmations(
  plan: SyncPlan | null,
): DeletionConfirmations {
  const [state, setState] = useState<DeletionState>(emptyState);
  const setConfirmed = useCallback(
    (kind: DeletionConfirmationKind, isConfirmed: boolean): void => {
      setState((current) => ({ ...current, [kind]: isConfirmed }));
    },
    [],
  );
  const reset = useCallback((): void => {
    setState(emptyState);
  }, []);
  const confirmations =
    plan === null
      ? []
      : groupsFor(plan).map((group) => ({
          count: group.count,
          isConfirmed: state[group.kind],
          kind: group.kind,
          onChange: (isConfirmed: boolean): void => {
            setConfirmed(group.kind, isConfirmed);
          },
        }));
  const unconfirmed = confirmations.filter(
    (confirmation) => !confirmation.isConfirmed,
  ).length;
  return {
    confirmations,
    reset,
    unconfirmed,
  };
}
