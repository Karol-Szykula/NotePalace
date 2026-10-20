import type { CliFlags, CliHandler } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import {
  formatFlag,
  jsonSuccess,
  requestedFormat,
  withCliErrors,
} from "src/services/commands/cli";
import {
  buildStatusReport,
  formatStatusReport,
} from "src/services/commands/status/report";

export interface StatusCliDeps {
  settings: ISettings;
}

export function statusCliFlags(): CliFlags {
  return {
    [formatFlag]: {
      description: t("cli.status.format"),
      value: "<text|json>",
    },
  };
}

export function createStatusCliHandler(deps: StatusCliDeps): CliHandler {
  return withCliErrors((params) => {
    const format = requestedFormat(params, "cli.status.invalidFormat");
    const report = buildStatusReport(deps.settings);
    return format === "json" ? jsonSuccess(report) : formatStatusReport(report);
  });
}
