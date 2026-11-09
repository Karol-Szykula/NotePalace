import type { JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { plural, t } from "src/i18n";
import { syncDialogClasses } from "../classes";

export type SyncResultProps =
  | { readonly applied: number; readonly outcome: "done" }
  | {
      readonly applied: number;
      readonly outcome: "stopped";
      readonly total: number;
    };

export function SyncResult(props: SyncResultProps): JSX.Element {
  const line =
    props.outcome === "stopped"
      ? t("syncDialog.stopped", { applied: props.applied, total: props.total })
      : plural("syncDialog.finished", props.applied);

  return (
    <div className={syncDialogClasses.result}>
      <p
        className={mergeClasses(
          syncDialogClasses.resultLine,
          props.outcome === "stopped"
            ? syncDialogClasses.resultStopped
            : undefined,
        )}
        role="status"
      >
        {line}
      </p>
    </div>
  );
}
