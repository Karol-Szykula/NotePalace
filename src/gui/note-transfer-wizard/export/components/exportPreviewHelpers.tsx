import { mergeClasses } from "src/gui/classes";
import type { Anki } from "src/services/anki/anki";
import { t } from "src/i18n";
import {
  decisionActFor,
  syncDecisionFor,
} from "src/services/notes/decision-table";
import type { SyncDecisionRow } from "src/services/notes/decision-table";
import type { ExportableBlock } from "./exportBlocks";
import { normalizeNoteText } from "src/services/notes/text";
import type { YamlNote } from "src/services/notes/document";
import type {
  NoteLifecycleEvent,
  NoteLifecycleRecord,
  NoteLifecycleStatus,
  NotePreviewStatus,
} from "src/services/notes/lifecycle";
import type { Vault } from "obsidian";
import { noteTransferWizardClasses } from "@shared/classes";
import { StatusChip, type ColumnDef } from "@shared/components";
import type { NoteDetailsData } from "@shared/components/NoteDetails";
import { obsidianWinsStrategy } from "@shared/types/ObsidianWinsStrategy";
import {
  countNotes,
  outcomeLabelKey,
  previewStatusOrder,
  rationaleText,
  selectionNoticeText,
} from "@shared/utils/preview";
import { exportNotesPreviewClasses } from "../classes";

export interface NotesPreviewProps {
  readonly anki: Anki;
  readonly className?: string;
  readonly currentPage: number;
  readonly deckName: string;
  readonly forcedNoteIds: Record<number, boolean>;
  readonly highlightKey?: number | null;
  readonly ignoredDirectories: string;
  readonly initialQuery?: string;
  readonly noteLifecycle: Record<number, NoteLifecycleRecord>;
  readonly notesSelectedToExport: Record<number, boolean>;
  readonly onForcedNoteIdsChange: (
    forcedNoteIds: Record<number, boolean>,
  ) => void;
  readonly onNotesSelectedToExportChange: (
    notesSelectedToExport: Record<number, boolean>,
  ) => void;
  readonly onPageChange: (page: number) => void;
  readonly onStatusesLoaded: (
    statuses: Record<number, NoteLifecycleStatus>,
  ) => void;
  readonly onTotalPagesChange: (totalPages: number) => void;
  readonly totalPages: number;
  readonly vault: Vault;
}

export type { PreviewQuery } from "@shared/hooks/usePreviewQuery";

export const previewPageSize = 100;

function blockFront(block: YamlNote): string {
  return normalizeNoteText(block.front);
}

export function blockSummary(block: YamlNote): string {
  return blockFront(block).slice(0, 80);
}

function tagsText(tags: string): string | undefined {
  const names = tags.split(/\s+/).filter(Boolean);
  return names.length > 0 ? names.join(", ") : undefined;
}

function exportRow(item: ExportableBlock): SyncDecisionRow {
  return syncDecisionFor("export", item.status);
}

const exportWriteActs: readonly NoteLifecycleEvent[] = [
  "ENROLL",
  "EXPORT",
  "PUSH",
  "FORCE_PUSH",
];

function isExportSelectedByDefault(status: NoteLifecycleStatus): boolean {
  return exportWriteActs.includes(
    decisionActFor("export", status) as NoteLifecycleEvent,
  );
}

export function exportBlockSelectedByDefault(item: ExportableBlock): boolean {
  const isSkipped = item.isDuplicated || item.isInvalid;
  return (
    !isSkipped &&
    (item.block.id === undefined || isExportSelectedByDefault(item.status))
  );
}

function rationaleOutcome(item: ExportableBlock): string {
  const row = exportRow(item);
  if (item.previewStatus === "upToDate") {
    return `${t(row.rationaleKey)} (${item.filePath})`;
  }
  return t(row.rationaleKey);
}

function rowRationale(item: ExportableBlock, isForced: boolean): string {
  if (item.isInvalid) {
    return t("preview.invalidRow");
  }
  return rationaleText(
    isForced,
    obsidianWinsStrategy.getForcedOutcome(exportRow(item)),
    rationaleOutcome(item),
  );
}

function previewReasonText(status: NotePreviewStatus): string {
  switch (status) {
    case "diverged":
      return t("preview.editedInBoth");
    case "new":
      return t("preview.notExportedYet");
    case "newerInAnki":
      return t("preview.newerInAnkiShort");
    case "newerInVault":
      return t("preview.newerInVaultShort");
    case "noFile":
      return t("preview.noFileShort");
    case "upToDate":
      return t("preview.alreadyUpToDateShort");
  }
}

export function selectionNotice(items: ExportableBlock[]): string {
  const reasons: string[] = [];
  for (const status of previewStatusOrder) {
    const count = items.filter((item) => item.previewStatus === status).length;
    if (count > 0) {
      reasons.push(`${countNotes(count)} ${previewReasonText(status)}`);
    }
  }
  return selectionNoticeText(reasons, t("preview.actionAll"));
}

export function buildCardColumns(
  forcedNoteIds: Record<number, boolean>,
): ColumnDef<ExportableBlock>[] {
  return [
    {
      header: t("preview.noteColumn"),
      render: (item: ExportableBlock) => {
        const row = exportRow(item);
        return (
          <div className={exportNotesPreviewClasses.previewTitle}>
            <span
              className={exportNotesPreviewClasses.previewTitleText}
              title={blockFront(item.block)}
            >
              {blockSummary(item.block)}
            </span>
            <StatusChip
              kind={row.kind}
              label={t(outcomeLabelKey[row.kind])}
              tooltip={rowRationale(item, forcedNoteIds[item.rowKey] ?? false)}
            />
          </div>
        );
      },
      width: "1fr",
    },
  ];
}

export function blockSearchableText(item: ExportableBlock): string {
  return [
    item.block.front,
    item.block.back,
    item.block.tags,
    item.block.model,
  ].join(" ");
}

export function countBlocksToRecreate(
  classified: ExportableBlock[],
  forcedNoteIds: Record<number, boolean>,
): number {
  return classified.filter(
    (item) =>
      !exportBlockSelectedByDefault(item) &&
      !forcedNoteIds[item.rowKey] &&
      item.status === "vaultOnly.ankiDeleted",
  ).length;
}

function exportRowClassName(item: ExportableBlock): string | undefined {
  return mergeClasses(
    exportNotesPreviewClasses.previewRow,
    item.previewStatus === "upToDate"
      ? exportNotesPreviewClasses.previewRowImported
      : undefined,
  );
}

function isHighlightedBlock(
  item: ExportableBlock,
  highlightKey: number | null,
): boolean {
  return (
    highlightKey !== null &&
    item.block.id !== undefined &&
    item.block.id === highlightKey
  );
}

export function exportRowClassNameFor(
  highlightKey: number | null,
): (item: ExportableBlock) => string | undefined {
  return (item) =>
    mergeClasses(
      exportRowClassName(item),
      isHighlightedBlock(item, highlightKey)
        ? noteTransferWizardClasses.previewHighlight
        : undefined,
    );
}

export function exportRowDetails(
  item: ExportableBlock,
  isForced: boolean,
): NoteDetailsData {
  return {
    back: item.block.back,
    model: item.block.model,
    path: item.filePath,
    rationale: rowRationale(item, isForced),
    tags: tagsText(item.block.tags),
  };
}
