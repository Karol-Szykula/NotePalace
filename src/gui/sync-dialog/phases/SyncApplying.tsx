import { useId } from "react";
import type { JSX } from "react";
import { t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncApplyingProps {
  readonly applied: number;
  readonly total: number;
}

export function SyncApplying({
  applied,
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
    </div>
  );
}
