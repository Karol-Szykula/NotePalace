import type { JSX } from "react";
import { t } from "src/i18n";
import { syncDialogClasses } from "./classes";

export function SyncDialogHeader(): JSX.Element {
  return (
    <header className={syncDialogClasses.header}>
      <h2 className={syncDialogClasses.title}>{t("syncDialog.title")}</h2>
    </header>
  );
}
