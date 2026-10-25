import type { CliData, CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import {
  CliError,
  dryRunFlag,
  forceFlag,
  formatFlag,
  isDryRun,
  isForce,
  jsonSuccess,
  requestedFormat,
  withCliErrors,
  type OutputFormat,
} from "src/services/commands/cli";
import { applyExportPlan } from "src/services/commands/export/deck";
import type { ExportReport } from "src/services/commands/export/contract";
import { planExport, type ExportPlan } from "src/services/commands/export/plan";
import { formatExportReport } from "src/services/commands/export/report";
import {
  buildExportRequest,
  scanExportScope,
  scopeLabel,
  type ExportScope,
} from "src/services/commands/export/request";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

const deckFlag = "deck";
const pathFlag = "path";

export interface ExportCliDeps {
  anki: Anki;
  save: () => Promise<void>;
  settings: ISettings;
  vault: Vault;
  yaml?: YamlEngine;
}

interface PlanCreate {
  deckName: string;
  file: string;
}

interface PlanEnrollment {
  file: string;
  noteId: number;
}

interface PlanPush {
  deckName: string;
  noteId: number;
}

interface ExportPlanOutput {
  creates: PlanCreate[];
  enrollments: PlanEnrollment[];
  force: boolean;
  media: string[];
  pushes: PlanPush[];
  report: ExportReport;
  scope: { kind: ExportScope["kind"]; value: string };
}

function flagValue(value: string | undefined): string | undefined {
  if (value === undefined || value === "" || value === "true") {
    return undefined;
  }
  return value;
}

function normalizedPath(path: string): string {
  let normalized = path.replace(/\\/g, "/");
  while (normalized.startsWith("./") || normalized.startsWith("/")) {
    normalized = normalized.slice(normalized.startsWith("./") ? 2 : 1);
  }
  while (normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

function scopeFromParams(params: CliData): ExportScope {
  const deckName = flagValue(params[deckFlag]);
  const path = flagValue(params[pathFlag]);
  if (deckName !== undefined && path !== undefined) {
    throw new CliError("scope_conflict", t("cli.export.scopeConflict"));
  }
  if (deckName !== undefined) {
    return { deckName, kind: "deck" };
  }
  if (path !== undefined) {
    const normalized = normalizedPath(path);
    if (normalized === "") {
      throw new CliError("path_invalid", t("cli.export.pathInvalid", { path }));
    }
    return { kind: "path", path: normalized };
  }
  throw new CliError("scope_missing", t("cli.export.scopeMissing"));
}

function scopeValue(scope: ExportScope): string {
  return scope.kind === "deck" ? scope.deckName : scope.path;
}

function mediaNames(plan: ExportPlan): string[] {
  return [
    ...new Set(
      [...plan.creates, ...plan.pushes].flatMap(({ note }) => note.mediaNames),
    ),
  ];
}

function planOutput(
  plan: ExportPlan,
  scope: ExportScope,
  force: boolean,
): ExportPlanOutput {
  return {
    creates: plan.creates.map(({ location, note }) => ({
      deckName: note.deckName,
      file: location.file.path,
    })),
    enrollments: plan.enrollments.map(({ location, noteId }) => ({
      file: location.file.path,
      noteId,
    })),
    force,
    media: mediaNames(plan),
    pushes: plan.pushes.map(({ note }) => ({
      deckName: note.deckName,
      noteId: note.noteId,
    })),
    report: plan.report,
    scope: { kind: scope.kind, value: scopeValue(scope) },
  };
}

function formatPlanText(plan: ExportPlanOutput, scope: ExportScope): string {
  return [
    t("cli.export.planTitle"),
    t("cli.export.planScope", { scope: scopeLabel(scope) }),
    formatExportReport(plan.report),
  ].join("\n");
}

function renderPlan(
  plan: ExportPlanOutput,
  scope: ExportScope,
  format: OutputFormat,
): string {
  return format === "json" ? jsonSuccess(plan) : formatPlanText(plan, scope);
}

function renderReport(report: ExportReport, format: OutputFormat): string {
  return format === "json" ? jsonSuccess(report) : formatExportReport(report);
}

export function exportCliFlags(): CliFlags {
  return {
    [deckFlag]: {
      description: t("cli.export.deck"),
      value: "<name>",
    },
    [dryRunFlag]: { description: t("cli.export.dryRun") },
    [forceFlag]: { description: t("cli.export.force") },
    [formatFlag]: {
      description: t("cli.export.format"),
      value: "<text|json>",
    },
    [pathFlag]: {
      description: t("cli.export.path"),
      value: "<folder>",
    },
  };
}

export function createExportCliHandler(deps: ExportCliDeps): CliHandler {
  const yaml = deps.yaml ?? obsidianYamlEngine;
  return withCliErrors(async (params) => {
    const format = requestedFormat(params, "cli.export.invalidFormat");
    const scope = scopeFromParams(params);
    const force = isForce(params);
    const scan = await scanExportScope(
      deps.vault,
      deps.settings.ignoredDirectories,
      scope,
      yaml,
    );
    const request = buildExportRequest(scan, {
      force,
      ignoredDirectories: deps.settings.ignoredDirectories,
      scope,
    });
    const plan = await planExport(
      deps.anki,
      deps.vault,
      deps.settings,
      scan,
      request,
    );
    if (isDryRun(params)) {
      return renderPlan(planOutput(plan, scope, force), scope, format);
    }
    const report = await applyExportPlan(
      deps.anki,
      deps.vault,
      deps.settings,
      plan,
      yaml,
    );
    await deps.save();
    return renderReport(report, format);
  });
}
