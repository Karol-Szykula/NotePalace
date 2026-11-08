import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t } from "src/i18n";
import { syncDialogClasses } from "./classes";

export interface SyncDialogFailedProps {
  readonly onRetry: () => void;
  readonly reason: string;
}

export function SyncDialogFailed({
  onRetry,
  reason,
}: SyncDialogFailedProps): JSX.Element {
  return (
    <div className={syncDialogClasses.failed}>
      <div className={syncDialogClasses.failedMessage} role="alert">
        <p className={syncDialogClasses.failedTitle}>
          {t("syncDialog.failed")}
        </p>
        <p className={syncDialogClasses.failedReason}>{reason}</p>
      </div>
      <Button onClick={onRetry}>{t("syncDialog.retry")}</Button>
    </div>
  );
}
