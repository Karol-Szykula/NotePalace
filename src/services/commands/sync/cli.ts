import type { CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import {
  CliError,
  dryRunFlag,
  formatFlag,
  isDryRun,
  jsonSuccess,
  requestedFormat,
  withCliErrors,
  type OutputFormat,
} from "src/services/commands/cli";
import { applySync } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { planSync } from "src/services/commands/sync/plan";
import {
  formatSyncPlan,
  formatSyncReport,
  type SyncReport,
} from "src/services/commands/sync/report";
import type { SyncApplyScope } from "src/services/commands/sync/scope";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export interface SyncCliDeps {
  anki: Anki;
  save: () => Promise<void>;
  settings: ISettings;
  vault: Vault;
  yaml?: YamlEngine;
}

function filledBlockIds(fills: SyncPlan["blockIdFills"]): number {
  return fills.reduce((count, fill) => count + fill.assignments.length, 0);
}

function renderPlan(plan: SyncPlan, format: OutputFormat): string {
  return format === "json"
    ? jsonSuccess(plan)
    : formatSyncPlan(plan.report, filledBlockIds(plan.blockIdFills));
}

function renderReport(report: SyncReport, format: OutputFormat): string {
  return format === "json" ? jsonSuccess(report) : formatSyncReport(report);
}

function requireTrackedDecks(settings: ISettings): void {
  if (Object.keys(settings.deckImportSnapshots).length === 0) {
    throw new CliError("no_imports", t("cli.sync.noImports"));
  }
}

export function syncCliFlags(): CliFlags {
  return {
    [dryRunFlag]: { description: t("cli.sync.dryRun") },
    [formatFlag]: {
      description: t("cli.sync.format"),
      value: "<text|json>",
    },
  };
}

export function createSyncCliHandler(deps: SyncCliDeps): CliHandler {
  const yaml = deps.yaml ?? obsidianYamlEngine;
  return withCliErrors(async (params) => {
    const format = requestedFormat(params, "cli.sync.invalidFormat");
    requireTrackedDecks(deps.settings);
    const plan = await planSync(deps.anki, deps.vault, deps.settings, yaml);
    if (isDryRun(params)) {
      return renderPlan(plan, format);
    }
    const scope: SyncApplyScope = {
      anki: deps.anki,
      settings: deps.settings,
      vault: deps.vault,
      yaml,
    };
    const report = await applySync(scope, plan);
    await deps.save();
    return renderReport(report, format);
  });
}
