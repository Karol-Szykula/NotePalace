import type { CliData, CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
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

const defaultFormat = "text";
const dryRunFlag = "dry-run";
const formatFlag = "format";
const jsonIndent = 2;

type OutputFormat = "json" | "text";

export interface SyncCliDeps {
  anki: Anki;
  save: () => Promise<void>;
  settings: ISettings;
  vault: Vault;
  yaml?: YamlEngine;
}

function outputFormat(params: CliData): OutputFormat {
  const format = params[formatFlag] ?? defaultFormat;
  if (format !== "text" && format !== "json") {
    throw new Error(t("cli.sync.invalidFormat", { format }));
  }
  return format;
}

function isDryRun(params: CliData): boolean {
  return params[dryRunFlag] === "true";
}

function jsonOutput(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item: unknown) =>
      item instanceof Map
        ? Object.fromEntries(item as Map<string, unknown>)
        : item,
    jsonIndent,
  );
}

function filledBlockIds(fills: SyncPlan["blockIdFills"]): number {
  return fills.reduce((count, fill) => count + fill.assignments.length, 0);
}

function renderPlan(plan: SyncPlan, format: OutputFormat): string {
  return format === "json"
    ? jsonOutput(plan)
    : formatSyncPlan(plan.report, filledBlockIds(plan.blockIdFills));
}

function renderReport(report: SyncReport, format: OutputFormat): string {
  return format === "json" ? jsonOutput(report) : formatSyncReport(report);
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
  return async (params) => {
    const format = outputFormat(params);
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
  };
}
