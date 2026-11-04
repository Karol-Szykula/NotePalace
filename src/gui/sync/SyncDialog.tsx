import type { JSX } from "react";
import { t } from "src/i18n";
import { syncDialogClasses } from "./classes";
import { SyncDialogFooter } from "./SyncDialogFooter";

export interface SyncDialogProps {
  readonly onClose: () => void;
}

export function SyncDialog({ onClose }: SyncDialogProps): JSX.Element {
  return (
    <div className={syncDialogClasses.dialog}>
      <header className={syncDialogClasses.header}>
        <h2 className={syncDialogClasses.title}>{t("syncDialog.title")}</h2>
      </header>
      <div className={syncDialogClasses.body} />
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
