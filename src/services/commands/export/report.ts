import { t } from "src/i18n";
import type { ExportReport } from "src/services/commands/export/contract";
import {
  countPart,
  duplicatePart,
  invalidPart,
  reportText,
} from "src/services/commands/report";

function baseReportParts(report: ExportReport): string[] {
  return [
    t("report.created", { count: report.created }),
    t("report.updated", { count: report.updated }),
    t("report.skipped", { count: report.skipped }),
    t("report.mediaFiles", { count: report.mediaFiles }),
  ];
}

function optionalReportParts(report: ExportReport): (string | undefined)[] {
  return [
    countPart(report.unchanged, "report.unchanged"),
    countPart(report.skippedUnmapped, "report.skippedUnmapped"),
    countPart(report.changedSincePreview, "report.changedSincePreview"),
    countPart(report.skippedForSync, "report.leftToSync"),
    countPart(report.skippedDeleted, "report.skippedDeleted"),
    countPart(report.forced, "report.forced"),
    duplicatePart(report.duplicates),
    invalidPart(report.invalidFiles),
  ];
}

export function formatExportReport(report: ExportReport): string {
  return reportText(baseReportParts(report), optionalReportParts(report));
}
