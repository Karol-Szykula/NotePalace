import { useState } from "react";
import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncMappingFooterProps {
  readonly isDirty: boolean;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

export function SyncMappingFooter({
  isDirty,
  onCancel,
  onSave,
}: SyncMappingFooterProps): JSX.Element {
  const [isConfirming, setIsConfirming] = useState(false);

  if (isConfirming) {
    return (
      <footer className={syncDialogClasses.footer}>
        <span className={syncDialogClasses.footerPrompt}>
          {t("syncDialog.discardChanges")}
        </span>
        <div className={syncDialogClasses.footerActions}>
          <Button
            className={syncDialogClasses.wideButton}
            onClick={() => setIsConfirming(false)}
          >
            {t("syncDialog.keepEditing")}
          </Button>
          <Button onClick={onCancel}>{t("syncDialog.discard")}</Button>
        </div>
      </footer>
    );
  }

  const cancel = (): void => {
    if (isDirty) {
      setIsConfirming(true);
      return;
    }
    onCancel();
  };

  return (
    <footer className={syncDialogClasses.footer}>
      <Button onClick={cancel}>{t("syncDialog.cancel")}</Button>
      <Button onClick={onSave}>{t("syncDialog.save")}</Button>
    </footer>
  );
}
