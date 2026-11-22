import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t, type MessageKey } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncFailedProps {
  readonly onRetry: () => void;
  readonly reason: string;
  readonly titleKey?: MessageKey | undefined;
}

export function SyncFailed({
  onRetry,
  reason,
  titleKey,
}: SyncFailedProps): JSX.Element {
  return (
    <div className={syncDialogClasses.failed}>
      <div className={syncDialogClasses.failedMessage} role="alert">
        <p className={syncDialogClasses.failedTitle}>
          {t(titleKey ?? "syncDialog.failed")}
        </p>
        <p className={syncDialogClasses.failedReason}>{reason}</p>
      </div>
      <Button onClick={onRetry}>{t("syncDialog.retry")}</Button>
    </div>
  );
}
