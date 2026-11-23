import { useState } from "react";
import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { mergeClasses } from "src/gui/classes";
import { plural, t } from "src/i18n";
import type { SyncApplied } from "src/services/commands/sync/apply";
import { logFailure } from "../log-failure";
import { syncDialogClasses } from "../classes";
import { formatRunReport, runReportGroups } from "../run-report";

export type SyncResultProps =
  | {
      readonly applied: number;
      readonly data?: SyncApplied | undefined;
      readonly outcome: "done";
    }
  | {
      readonly applied: number;
      readonly data?: SyncApplied | undefined;
      readonly outcome: "stopped";
      readonly total: number;
    };

type CopyState = "copied" | "failed" | "idle";

export function SyncResult(props: SyncResultProps): JSX.Element {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const groups = props.data === undefined ? [] : runReportGroups(props.data);
  const line =
    props.outcome === "stopped"
      ? t("syncDialog.stopped", { applied: props.applied, total: props.total })
      : plural("syncDialog.finished", props.applied);
  const onCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(formatRunReport(groups));
      setCopyState("copied");
    } catch (error) {
      setCopyState("failed");
      logFailure("copy sync report failed", error);
    }
  };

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
      <div className={syncDialogClasses.resultReport}>
        {groups.map((group) => (
          <section key={group.id}>
            <h3 className={syncDialogClasses.reportGroupTitle}>
              {t(group.titleKey)} {group.notes.length}
            </h3>
            <ul className={syncDialogClasses.reportNotes}>
              {group.notes.map((note) => (
                <li key={note.id}>{note.title}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {props.data === undefined ? null : (
        <div className={syncDialogClasses.resultActions}>
          <Button onClick={() => void onCopy()}>
            {t(
              copyState === "copied"
                ? "syncDialog.copied"
                : "syncDialog.copyReport",
            )}
          </Button>
          {copyState === "failed" ? (
            <p role="alert">{t("syncDialog.copyFailed")}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
