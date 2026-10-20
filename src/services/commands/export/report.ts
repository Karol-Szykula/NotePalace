import { t, type MessageKey } from "src/i18n";
import type { ExportReport } from "src/services/commands/export/contract";

function baseReportParts(report: ExportReport): string[] {
  return [
    t("report.created", { count: report.created }),
    t("report.updated", { count: report.updated }),
    t("report.skipped", { count: report.skipped }),
    t("report.mediaFiles", { count: report.mediaFiles }),
  ];
}

function countPart(count: number, key: MessageKey): string | undefined {
  return count > 0 ? t(key, { count }) : undefined;
}

function optionalReportParts(report: ExportReport): string[] {
  return [
    countPart(report.unchanged, "report.unchanged"),
    countPart(report.skippedUnmapped, "report.skippedUnmapped"),
    countPart(report.changedSincePreview, "report.changedSincePreview"),
    countPart(report.skippedForSync, "report.leftToSync"),
    countPart(report.skippedDeleted, "report.skippedDeleted"),
    countPart(report.forced, "report.forced"),
  ].filter((part): part is string => part !== undefined);
}

export function formatExportReport(report: ExportReport): string {
  const parts = [...baseReportParts(report), ...optionalReportParts(report)];
  return `${parts.join(", ")}.`;
}
