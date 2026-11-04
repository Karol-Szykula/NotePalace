import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t } from "src/i18n";
import { syncDialogClasses } from "./classes";

export interface SyncDialogFooterProps {
  readonly onClose: () => void;
}

export function SyncDialogFooter({
  onClose,
}: SyncDialogFooterProps): JSX.Element {
  return (
    <footer className={syncDialogClasses.footer}>
      <Button className={syncDialogClasses.close} onClick={onClose}>
        {t("syncDialog.close")}
      </Button>
    </footer>
  );
}
