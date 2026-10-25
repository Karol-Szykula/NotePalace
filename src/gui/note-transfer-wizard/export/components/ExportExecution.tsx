import { useEffect, useRef, useState, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { t } from "src/i18n";
import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { NoteLifecycleStatus } from "src/services/notes/lifecycle";
import type { ISettings } from "src/conf/settings";
import {
  executeExport,
  type ExportReport,
} from "src/services/commands/export/deck";
import type { ExportScope } from "src/services/commands/export/contract";
import { formatExportReport } from "src/services/commands/export/report";
import { commonWizardClasses } from "@shared/classes";

export interface ExportExecutionProps {
  readonly anki: Anki;
  readonly className?: string | undefined;
  readonly forcedNoteIds: Record<number, boolean>;
  readonly ignoredDirectories: string;
  readonly notesSelectedToExport: Record<number, boolean>;
  readonly onFailure?: (() => void) | undefined;
  readonly onFinish: (report: ExportReport) => void;
  readonly previewStatuses?: Record<number, NoteLifecycleStatus> | undefined;
  readonly scope: ExportScope;
  readonly settings: ISettings;
  readonly vault: Vault;
}

type ExecutionPhase = "running" | "done" | "failed";

function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown export error.";
}

function forcedIdsList(forcedNoteIds: Record<number, boolean>): number[] {
  return Object.entries(forcedNoteIds)
    .filter(([, isForced]) => isForced)
    .map(([noteId]) => Number(noteId));
}

export function ExportExecution({
  anki,
  notesSelectedToExport,
  className,
  forcedNoteIds,
  ignoredDirectories,
  onFailure,
  onFinish,
  previewStatuses,
  scope,
  settings,
  vault,
}: ExportExecutionProps): JSX.Element {
  const [phase, setPhase] = useState<ExecutionPhase>("running");
  const [progress, setProgress] = useState("");
  const [failure, setFailure] = useState("");
  const [report, setReport] = useState<ExportReport | null>(null);
  const exportStarted = useRef(false);

  const runExport = async () => {
    setPhase("running");
    setFailure("");
    try {
      const finished = await executeExport(anki, vault, settings, {
        decisions: notesSelectedToExport,
        forcedNoteIds: forcedIdsList(forcedNoteIds),
        ignoredDirectories,
        onProgress: (processed, total) => {
          setProgress(t("report.exportingProgress", { processed, total }));
        },
        previewStatuses,
        scope,
      });
      setReport(finished);
      setPhase("done");
      onFinish(finished);
    } catch (error) {
      setFailure(failureMessage(error));
      setPhase("failed");
      onFailure?.();
    }
  };

  const startExportOnce = () => {
    if (exportStarted.current) {
      return;
    }
    exportStarted.current = true;
    void runExport();
  };

  useEffect(startExportOnce, []);

  return (
    <div className={mergeClasses(commonWizardClasses.pageView, className)}>
      {phase === "running" && <p>{progress || t("report.exporting")}</p>}
      {phase === "failed" && (
        <p>{t("notice.exportFailed", { error: failure })}</p>
      )}
      {phase === "done" && report && <p>{formatExportReport(report)}</p>}
    </div>
  );
}
