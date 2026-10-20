import { t, type MessageKey } from "src/i18n";
import type { ImportExecutionReport } from "src/services/commands/import/contract";

function baseReportParts(report: ImportExecutionReport): string[] {
  return [
    t("report.created", { count: report.created }),
    t("report.overwritten", { count: report.overwritten }),
    t("report.skipped", { count: report.skipped }),
    t("report.mediaFiles", { count: report.mediaFiles }),
  ];
}

function countPart(count: number, key: MessageKey): string | undefined {
  return count > 0 ? t(key, { count }) : undefined;
}

function foldersPart(count: number): string | undefined {
  return count > 1 ? t("report.folders", { count }) : undefined;
}

function optionalReportParts(report: ImportExecutionReport): string[] {
  return [
    countPart(report.skippedUnmapped, "report.skippedUnmapped"),
    countPart(report.mediaNotImported, "report.mediaNotImported"),
    countPart(report.changedSincePreview, "report.changedSincePreview"),
    countPart(report.vanishedFromDeck, "report.vanishedFromDeck"),
    foldersPart(report.folders),
    countPart(report.forced, "report.forced"),
    countPart(report.skippedNewerInVault, "report.skippedNewerInVault"),
    countPart(report.skippedLeftToSync, "report.skippedLeftToSync"),
  ].filter((part): part is string => part !== undefined);
}

export function formatImportReport(report: ImportExecutionReport): string {
  const parts = [...baseReportParts(report), ...optionalReportParts(report)];
  const cancelled = report.cancelled ? t("report.cancelled") : "";
  return `${parts.join(", ")}${cancelled}.`;
}
