import { useEffect, useRef, useState, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { t } from "src/i18n";
import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type {
  NoteLifecycleRecord,
  NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import type { FieldMapping as FieldMap } from "src/entities/field-mapping";
import type { VaultNoteIndex } from "src/services/vault/vault";
import {
  executeImport,
  type ImportExecutionReport,
} from "src/services/commands/import/deck";
import { formatImportReport } from "src/services/commands/import/report";
import { fetchNotesByIds } from "src/services/anki/read";
import { commonWizardClasses } from "../../shared/classes";

export interface ImportExecutionProps {
  readonly anki: Anki;
  readonly className?: string | undefined;
  readonly deckName: string;
  readonly fieldMappings: Record<string, FieldMap>;
  readonly forcedNoteIds: Record<number, boolean>;
  readonly noteLifecycle: Record<number, NoteLifecycleRecord>;
  readonly notes: AnkiNoteInfo[];
  readonly notesSelectedToImport: Record<number, boolean>;
  readonly onFailure?: (() => void) | undefined;
  readonly onFinish: (report: ImportExecutionReport) => void;
  readonly previewStatuses?: Record<number, NoteLifecycleStatus> | undefined;
  readonly vault: Vault;
  readonly vaultNoteIndex?: VaultNoteIndex | undefined;
}

interface ImportRunContext {
  anki: Anki;
  deckName: string;
  fieldMappings: Record<string, FieldMap>;
  forcedNoteIds: Record<number, boolean>;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
  notes: AnkiNoteInfo[];
  notesSelectedToImport: Record<number, boolean>;
  onProgress: (processed: number, total: number) => void;
  previewStatuses: Record<number, NoteLifecycleStatus> | undefined;
  vault: Vault;
  vaultNoteIndex: VaultNoteIndex | undefined;
}

interface ImportExecutionState {
  failure: string;
  phase: ExecutionPhase;
  progress: string;
  report: ImportExecutionReport | null;
}

type ExecutionPhase = "running" | "done" | "failed";

function selectedNoteIds(
  notes: AnkiNoteInfo[],
  notesSelectedToImport: Record<number, boolean>,
): number[] {
  return notes
    .filter((note) => notesSelectedToImport[note.noteId] ?? false)
    .map((note) => note.noteId);
}

function ankiWinsNoteIds(forcedNoteIds: Record<number, boolean>): number[] {
  return Object.entries(forcedNoteIds)
    .filter(([, isForced]) => isForced)
    .map(([noteId]) => Number(noteId));
}

async function runImportExecution(
  context: ImportRunContext,
): Promise<ImportExecutionReport> {
  const freshNotes = await fetchNotesByIds(
    context.anki,
    selectedNoteIds(context.notes, context.notesSelectedToImport),
  );
  return executeImport(context.anki, context.vault, {
    freshNotes,
    previewStatuses: context.previewStatuses,
    ankiWinsNoteIds: ankiWinsNoteIds(context.forcedNoteIds),
    decisions: context.notesSelectedToImport,
    deckName: context.deckName,
    fieldMappings: context.fieldMappings,
    noteLifecycle: context.noteLifecycle,
    notes: context.notes,
    onProgress: context.onProgress,
    targetFolder: "",
    vaultNoteIndex: context.vaultNoteIndex,
  });
}

function useImportExecution({
  anki,
  deckName,
  fieldMappings,
  forcedNoteIds,
  noteLifecycle,
  notes,
  notesSelectedToImport,
  onFailure,
  onFinish,
  previewStatuses,
  vault,
  vaultNoteIndex,
}: ImportExecutionProps): ImportExecutionState {
  const [phase, setPhase] = useState<ExecutionPhase>("running");
  const [progress, setProgress] = useState("");
  const [failure, setFailure] = useState("");
  const [report, setReport] = useState<ImportExecutionReport | null>(null);
  const importStarted = useRef(false);

  const handleProgress = (processed: number, total: number) => {
    setProgress(t("report.importingProgress", { processed, total }));
  };

  const runImport = async () => {
    setPhase("running");
    setFailure("");
    try {
      const finished = await runImportExecution({
        anki,
        deckName,
        fieldMappings,
        forcedNoteIds,
        noteLifecycle,
        notes,
        notesSelectedToImport,
        onProgress: handleProgress,
        previewStatuses,
        vault,
        vaultNoteIndex,
      });
      setReport(finished);
      setPhase("done");
      onFinish(finished);
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : "Unknown import error.",
      );
      setPhase("failed");
      onFailure?.();
    }
  };

  const startImportOnce = () => {
    if (importStarted.current) {
      return;
    }
    importStarted.current = true;
    void runImport();
  };

  useEffect(startImportOnce, []);

  return { failure, phase, progress, report };
}

export function ImportExecution({
  className,
  ...props
}: ImportExecutionProps): JSX.Element {
  const { failure, phase, progress, report } = useImportExecution(props);

  return (
    <div className={mergeClasses(commonWizardClasses.pageView, className)}>
      {phase === "running" && <p>{progress || t("report.importing")}</p>}
      {phase === "failed" && (
        <p>{t("notice.importFailed", { error: failure })}</p>
      )}
      {phase === "done" && report && <p>{formatImportReport(report)}</p>}
    </div>
  );
}
