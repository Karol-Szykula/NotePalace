import type { JSX } from "react";
import { plural } from "src/i18n";
import { syncDialogClasses } from "../classes";

export type DeletionConfirmationKind =
  "deleteNote" | "deleteVault" | "forgetAnkiGone";

export interface DeletionConfirmation {
  readonly count: number;
  readonly isConfirmed: boolean;
  readonly kind: DeletionConfirmationKind;
  readonly onChange: (isConfirmed: boolean) => void;
}

export interface SyncDeletionConfirmationProps {
  readonly confirmation: DeletionConfirmation;
}

const labelKeys: Record<DeletionConfirmationKind, string> = {
  deleteNote: "syncDialog.confirmDeleteNotes",
  deleteVault: "syncDialog.confirmDeleteVault",
  forgetAnkiGone: "syncDialog.confirmForgetAnkiGone",
};

export function SyncDeletionConfirmation({
  confirmation,
}: SyncDeletionConfirmationProps): JSX.Element {
  return (
    <label className={syncDialogClasses.confirmation}>
      <input
        checked={confirmation.isConfirmed}
        className={syncDialogClasses.confirmationInput}
        onChange={(event) => confirmation.onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      <span className={syncDialogClasses.confirmationLabel}>
        {plural(labelKeys[confirmation.kind], confirmation.count)}
      </span>
    </label>
  );
}
