import { t } from "src/i18n";
import type {
  ExecuteImportRequest,
  ImportExecutionReport,
} from "src/services/commands/import/contract";
import {
  countPart,
  duplicatePart,
  invalidPart,
  reportText,
} from "src/services/commands/report";
import type { DuplicateNoteId } from "src/services/vault/vault";

export interface PlanCounts {
  changedSincePreview: number;
  created: number;
  forced: number;
  overwritten: number;
  skippedLeftToSync: number;
  skippedNewerInVault: number;
}

interface PlanReportParams {
  counts: PlanCounts;
  duplicates: DuplicateNoteId[];
  folderCount: number;
  request: ExecuteImportRequest;
  selectedCount: number;
  skippedUnmapped: number;
  vanished: number;
}

export function predictedImportReport({
  counts,
  duplicates,
  folderCount,
  request,
  selectedCount,
  skippedUnmapped,
  vanished,
}: PlanReportParams): ImportExecutionReport {
  const invalidFiles = request.vaultScan?.invalidFiles ?? [];
  return {
    cancelled: false,
    changedSincePreview: counts.changedSincePreview,
    created: counts.created,
    duplicated: duplicates.length,
    duplicates,
    folders: folderCount,
    forced: counts.forced,
    invalid: invalidFiles.length,
    invalidFiles,
    mediaFiles: 0,
    mediaNotImported: 0,
    overwritten: counts.overwritten,
    skipped: request.notes.length - selectedCount,
    skippedLeftToSync: counts.skippedLeftToSync,
    skippedNewerInVault: counts.skippedNewerInVault,
    skippedUnmapped,
    syncedHashes: {},
    syncedNotes: {},
    vanishedFromDeck: vanished,
  };
}

function baseReportParts(report: ImportExecutionReport): string[] {
  return [
    t("report.created", { count: report.created }),
    t("report.overwritten", { count: report.overwritten }),
    t("report.skipped", { count: report.skipped }),
    t("report.mediaFiles", { count: report.mediaFiles }),
  ];
}

function foldersPart(count: number): string | undefined {
  return count > 1 ? t("report.folders", { count }) : undefined;
}

function optionalReportParts(
  report: ImportExecutionReport,
): (string | undefined)[] {
  return [
    countPart(report.skippedUnmapped, "report.skippedUnmapped"),
    countPart(report.mediaNotImported, "report.mediaNotImported"),
    countPart(report.changedSincePreview, "report.changedSincePreview"),
    countPart(report.vanishedFromDeck, "report.vanishedFromDeck"),
    foldersPart(report.folders),
    countPart(report.forced, "report.forced"),
    countPart(report.skippedNewerInVault, "report.skippedNewerInVault"),
    countPart(report.skippedLeftToSync, "report.skippedLeftToSync"),
    duplicatePart(report.duplicates),
    invalidPart(report.invalidFiles),
  ];
}

export function formatImportReport(report: ImportExecutionReport): string {
  const cancelled = report.cancelled ? t("report.cancelled") : "";
  return reportText(
    baseReportParts(report),
    optionalReportParts(report),
    cancelled,
  );
}
