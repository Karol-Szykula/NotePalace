import { useId } from "react";
import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { t } from "src/i18n";
import { syncDialogClasses } from "../classes";

interface ClosePromptProps {
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

function ClosePrompt({ onCancel, onConfirm }: ClosePromptProps): JSX.Element {
  return (
    <div className={syncDialogClasses.closePrompt} role="alert">
      <p>{t("syncDialog.stopAndClose")}</p>
      <div className={syncDialogClasses.closePromptActions}>
        <Button onClick={onCancel}>{t("syncDialog.keepRunning")}</Button>
        <Button onClick={onConfirm}>
          {t("syncDialog.stopAndCloseButton")}
        </Button>
      </div>
    </div>
  );
}

export interface SyncApplyingProps {
  readonly applied: number;
  readonly current?: string | undefined;
  readonly isCloseRequested?: boolean | undefined;
  readonly isStopping?: boolean | undefined;
  readonly onCancelClose?: (() => void) | undefined;
  readonly onConfirmClose?: (() => void) | undefined;
  readonly onStop?: (() => void) | undefined;
  readonly total: number;
}

export function SyncApplying({
  applied,
  current,
  isCloseRequested,
  isStopping,
  onCancelClose,
  onConfirmClose,
  onStop,
  total,
}: SyncApplyingProps): JSX.Element {
  const labelId = useId();

  return (
    <div className={syncDialogClasses.applying}>
      <p className={syncDialogClasses.applyingLabel} id={labelId}>
        {t("syncDialog.applying", { applied, total })}
      </p>
      <progress
        aria-labelledby={labelId}
        className={syncDialogClasses.applyingBar}
        max={total}
        value={applied}
      />
      {current === undefined || current === "" ? null : (
        <p className={syncDialogClasses.applyingCurrent}>
          {t("syncDialog.writingNote", { title: current })}
        </p>
      )}
      {isCloseRequested === true &&
      onCancelClose !== undefined &&
      onConfirmClose !== undefined ? (
        <ClosePrompt onCancel={onCancelClose} onConfirm={onConfirmClose} />
      ) : null}
      {onStop === undefined || isCloseRequested === true ? null : (
        <Button disabled={isStopping} onClick={onStop}>
          {t(isStopping ? "syncDialog.stopping" : "syncDialog.stop")}
        </Button>
      )}
    </div>
  );
}
