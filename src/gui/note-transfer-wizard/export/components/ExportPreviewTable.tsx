import { type JSX } from "react";
import { plural, t } from "src/i18n";
import { syncDecisionFor } from "src/services/notes/decision-table";
import { NotesTable, type ColumnDef } from "@shared/components";
import type { NotesTableProps } from "@shared/components/NotesTable";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
} from "src/services/vault/vault";
import { obsidianWinsStrategy } from "@shared/types/ObsidianWinsStrategy";
import { recreateWarning } from "@shared/utils/preview";
import {
  blockSummary,
  countBlocksToRecreate,
  exportBlockSelectedByDefault,
  exportRowClassNameFor,
  exportRowDetails,
  previewPageSize,
  selectionNotice,
  type PreviewQuery,
} from "./exportPreviewHelpers";
import type { ExportableBlock } from "./exportBlocks";

interface PreviewMessageProps {
  readonly className: string;
  readonly text: string;
}

export function PreviewMessage({
  className,
  text,
}: PreviewMessageProps): JSX.Element {
  return (
    <div className={className}>
      <p>{text}</p>
    </div>
  );
}

interface ExportPreviewTableProps {
  readonly classified: ExportableBlock[];
  readonly className: string;
  readonly columns: ColumnDef<ExportableBlock>[];
  readonly currentPage: number;
  readonly duplicates: DuplicateNoteId[];
  readonly emptyMatchText?: string | undefined;
  readonly filteredBlocks: ExportableBlock[];
  readonly forcedNoteIds: Record<number, boolean>;
  readonly highlightKey?: number | null;
  readonly invalidFiles: InvalidVaultFile[];
  readonly notesSelectedToExport: Record<number, boolean>;
  readonly onForcedNoteIdsChange: (
    forcedNoteIds: Record<number, boolean>,
  ) => void;
  readonly onNotesSelectedToExportChange: (
    notesSelectedToExport: Record<number, boolean>,
  ) => void;
  readonly query: PreviewQuery;
}

type ExportTableProps = Omit<ExportPreviewTableProps, "className">;

function buildExportTableProps(
  params: ExportTableProps,
): NotesTableProps<ExportableBlock> {
  return {
    allItems: params.classified,
    columns: params.columns,
    countText: (selectedCount, total) =>
      t("preview.notesToExport", { selected: selectedCount, total }),
    currentPage: params.currentPage,
    duplicateWarning: duplicateWarning(params.duplicates),
    emptyMatchText:
      params.emptyMatchText ??
      t("preview.noSearchMatches", {
        query: params.query.debouncedQuery,
      }),
    forcedNoteIds: params.forcedNoteIds,
    forceStrategy: obsidianWinsStrategy,
    getDefaultSelected: exportBlockSelectedByDefault,
    getNoteId: (item) => item.rowKey,
    getRow: (item) => syncDecisionFor("export", item.status),
    getRowAriaLabel: (item) =>
      t("preview.selectRow", { summary: blockSummary(item.block) }),
    getRowClassName: exportRowClassNameFor(params.highlightKey ?? null),
    getRowDetails: (item) =>
      exportRowDetails(item, params.forcedNoteIds[item.rowKey] ?? false),
    getRowTitle: (item) => blockSummary(item.block),
    invalidWarning: invalidWarning(params.invalidFiles),
    getStatus: (item) => item.status,
    isResurrectable: (item) => item.status === "vaultOnly.ankiDeleted",
    isSelectionLocked: (item) => item.block.id === undefined,
    items: params.filteredBlocks,
    notesSelectedToImport: params.notesSelectedToExport,
    onForceChange: (forced, selected) => {
      params.onForcedNoteIdsChange(forced);
      params.onNotesSelectedToExportChange(selected);
    },
    onSelectionChange: params.onNotesSelectedToExportChange,
    pageSize: previewPageSize,
    resurrectionWarning: recreateWarning(
      countBlocksToRecreate(params.classified, params.forcedNoteIds),
      "Anki",
    ),
    search: {
      label: t("preview.searchLabel"),
      onChange: params.query.onQueryChange,
      onClear: params.query.onQueryClear,
      placeholder: t("preview.searchPlaceholder"),
      value: params.query.query,
    },
    selectionNotice: selectionNotice(params.classified),
  };
}

function duplicateWarning(
  duplicates: readonly DuplicateNoteId[],
): string | undefined {
  if (duplicates.length === 0) {
    return undefined;
  }
  return plural("preview.duplicateWarning", duplicates.length, {
    ids: duplicates.map((duplicate) => duplicate.noteId).join(", "),
  });
}

function invalidWarning(
  invalidFiles: readonly InvalidVaultFile[],
): string | undefined {
  if (invalidFiles.length === 0) {
    return undefined;
  }
  return plural("preview.invalidFilesWarning", invalidFiles.length, {
    files: invalidFiles.map(invalidFileLabel).join(", "),
  });
}

function invalidFileLabel(file: InvalidVaultFile): string {
  return t("preview.invalidFileDetail", {
    blocks: file.blocks,
    path: file.path,
  });
}

export function ExportPreviewTable({
  className,
  ...tableProps
}: ExportPreviewTableProps): JSX.Element {
  return (
    <div className={className}>
      <NotesTable {...buildExportTableProps(tableProps)} />
    </div>
  );
}
