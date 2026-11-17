import { useState } from "react";
import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncMappingFooterProps {
  readonly isDirty: boolean;
  readonly isSaving: boolean;
  readonly onCancel: () => void;
  readonly onDismissSaveFailure: () => void;
  readonly onSave: () => void;
  readonly saveFailure: string | null;
}

function FailureFooter(
  props: Readonly<{
    isSaving: boolean;
    onDismissSaveFailure: () => void;
    onSave: () => void;
    reason: string;
  }>,
): JSX.Element {
  return (
    <footer className={syncDialogClasses.footer}>
      <span className={syncDialogClasses.footerPrompt}>
        {t("syncDialog.saveFailed", { reason: props.reason })}
      </span>
      <div className={syncDialogClasses.footerActions}>
        <Button
          className={syncDialogClasses.wideButton}
          onClick={props.onDismissSaveFailure}
        >
          {t("syncDialog.keepEditing")}
        </Button>
        <Button disabled={props.isSaving} onClick={props.onSave}>
          {t("syncDialog.retry")}
        </Button>
      </div>
    </footer>
  );
}

export function SyncMappingFooter({
  isDirty,
  isSaving,
  onCancel,
  onDismissSaveFailure,
  onSave,
  saveFailure,
}: SyncMappingFooterProps): JSX.Element {
  const [isConfirming, setIsConfirming] = useState(false);

  if (saveFailure !== null) {
    return (
      <FailureFooter
        isSaving={isSaving}
        onDismissSaveFailure={onDismissSaveFailure}
        onSave={onSave}
        reason={saveFailure}
      />
    );
  }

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
      <Button disabled={isSaving} onClick={onSave}>
        {t("syncDialog.save")}
      </Button>
    </footer>
  );
}
