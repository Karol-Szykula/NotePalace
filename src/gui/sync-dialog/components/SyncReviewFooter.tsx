import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { plural, t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncReviewFooterProps {
  readonly isApplyDisabled: boolean;
  readonly missingDecisions: number;
  readonly onApply: () => void;
  readonly onClose: () => void;
}

export function SyncReviewFooter({
  isApplyDisabled,
  missingDecisions,
  onApply,
  onClose,
}: SyncReviewFooterProps): JSX.Element {
  return (
    <footer className={syncDialogClasses.footer}>
      <div className={syncDialogClasses.reviewFooterPrompt}>
        {missingDecisions > 0 ? (
          <span>{plural("syncDialog.decisionsLeft", missingDecisions)}</span>
        ) : null}
      </div>
      <div className={syncDialogClasses.footerActions}>
        <Button className={syncDialogClasses.close} onClick={onClose}>
          {t("syncDialog.close")}
        </Button>
        <Button
          className={syncDialogClasses.wideButton}
          disabled={isApplyDisabled}
          onClick={onApply}
        >
          {t("syncDialog.apply")}
        </Button>
      </div>
    </footer>
  );
}
