import type { JSX } from "react";
import { plural, t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export interface SyncScanningProps {
  readonly scanned: number;
}

export function SyncScanning({ scanned }: SyncScanningProps): JSX.Element {
  return (
    <div className={syncDialogClasses.scanning}>
      <span aria-hidden="true" className={syncDialogClasses.scanningSpinner} />
      <span aria-hidden="true">{plural("syncDialog.scanning", scanned)}</span>
      <span className={syncDialogClasses.visuallyHidden} role="status">
        {t("syncDialog.scanningStatus")}
      </span>
    </div>
  );
}
