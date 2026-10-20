import type { CliData, CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { plural, t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import { completeImport } from "src/services/commands/import/complete";
import type {
  ExecuteImportRequest,
  ImportExecutionReport,
} from "src/services/commands/import/contract";
import { executeImport } from "src/services/commands/import/deck";
import { planImport, type ImportPlan } from "src/services/commands/import/plan";
import { formatImportReport } from "src/services/commands/import/report";
import { buildImportRequest } from "src/services/commands/import/request";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

const defaultFormat = "text";
const deckFlag = "deck";
const dryRunFlag = "dry-run";
const forceFlag = "force";
const formatFlag = "format";
const jsonIndent = 2;

type OutputFormat = "json" | "text";

export interface ImportCliDeps {
  anki: Anki;
  save: () => Promise<void>;
  settings: ISettings;
  vault: Vault;
  yaml?: YamlEngine;
}

interface ImportPlanFolder {
  folder: string;
  noteIds: number[];
}

interface ImportPlanOutput {
  deckName: string;
  folders: ImportPlanFolder[];
  force: boolean;
  media: string[];
  report: ImportExecutionReport;
  targetFolder: string;
}

function requestedFormat(params: CliData): OutputFormat {
  const format = params[formatFlag] ?? defaultFormat;
  if (format !== "text" && format !== "json") {
    throw new Error(t("cli.import.invalidFormat", { format }));
  }
  return format;
}

function isDryRun(params: CliData): boolean {
  return params[dryRunFlag] === "true";
}

function isForce(params: CliData): boolean {
  return params[forceFlag] === "true";
}

function requiredDeckName(params: CliData): string {
  const value = params[deckFlag];
  if (value === undefined || value === "" || value === "true") {
    throw new Error(t("cli.import.deckMissing"));
  }
  return value;
}

function mapAwareReplacer(_key: string, item: unknown): unknown {
  return item instanceof Map
    ? Object.fromEntries(item as Map<string, unknown>)
    : item;
}

function jsonOutput(value: unknown): string {
  return JSON.stringify(value, mapAwareReplacer, jsonIndent);
}

function folderSummaries(plan: ImportPlan): ImportPlanFolder[] {
  return [...plan.byFolder.entries()]
    .map(([folder, items]) => ({
      folder,
      noteIds: items.map((item) => item.note.noteId),
    }))
    .sort((first, second) => first.folder.localeCompare(second.folder));
}

function planOutput(
  request: ExecuteImportRequest,
  plan: ImportPlan,
  force: boolean,
): ImportPlanOutput {
  return {
    deckName: request.deckName,
    folders: folderSummaries(plan),
    force,
    media: plan.media,
    report: plan.report,
    targetFolder: request.targetFolder,
  };
}

function importableNoteCount(plan: ImportPlanOutput): number {
  return plan.folders.reduce(
    (count, folder) => count + folder.noteIds.length,
    0,
  );
}

function skippedNoteCount(report: ImportExecutionReport): number {
  return (
    report.skipped +
    report.skippedLeftToSync +
    report.skippedNewerInVault +
    report.skippedUnmapped
  );
}

function planSummaryLine(plan: ImportPlanOutput): string {
  return t("cli.import.planSummary", {
    folders: plural("cli.import.planFolders", plan.folders.length),
    notes: plural("cli.import.planNotes", importableNoteCount(plan)),
  });
}

function planIssueLines(plan: ImportPlanOutput): string[] {
  const lines: string[] = [];
  if (plan.report.forced > 0) {
    lines.push(t("report.forced", { count: plan.report.forced }));
  }
  const skipped = skippedNoteCount(plan.report);
  if (skipped > 0) {
    lines.push(t("report.skipped", { count: skipped }));
  }
  return lines;
}

function formatPlanText(plan: ImportPlanOutput): string {
  return [
    t("cli.import.planTitle"),
    planSummaryLine(plan),
    ...planIssueLines(plan),
  ].join("\n");
}

function renderPlan(plan: ImportPlanOutput, format: OutputFormat): string {
  return format === "json" ? jsonOutput(plan) : formatPlanText(plan);
}

function renderReport(
  report: ImportExecutionReport,
  format: OutputFormat,
): string {
  return format === "json" ? jsonOutput(report) : formatImportReport(report);
}

export function importCliFlags(): CliFlags {
  return {
    [deckFlag]: {
      description: t("cli.import.deck"),
      required: true,
      value: "<name>",
    },
    [dryRunFlag]: { description: t("cli.import.dryRun") },
    [forceFlag]: { description: t("cli.import.force") },
    [formatFlag]: {
      description: t("cli.import.format"),
      value: "<text|json>",
    },
  };
}

async function previewImport(
  deps: ImportCliDeps,
  request: ExecuteImportRequest,
  force: boolean,
  format: OutputFormat,
  yaml: YamlEngine,
): Promise<string> {
  const plan = await planImport(deps.anki, deps.vault, request, yaml);
  return renderPlan(planOutput(request, plan, force), format);
}

async function saveImport(
  deps: ImportCliDeps,
  request: ExecuteImportRequest,
  report: ImportExecutionReport,
): Promise<void> {
  await completeImport({
    fieldMappings: request.fieldMappings,
    report,
    saveSettings: deps.save,
    selectedDeckName: request.deckName,
    settings: deps.settings,
    vault: deps.vault,
  });
}

async function runImport(
  deps: ImportCliDeps,
  request: ExecuteImportRequest,
  format: OutputFormat,
  yaml: YamlEngine,
): Promise<string> {
  const report = await executeImport(deps.anki, deps.vault, request, yaml);
  await saveImport(deps, request, report);
  return renderReport(report, format);
}

function requestOptions(params: CliData): {
  deckName: string;
  force: boolean;
} {
  return { deckName: requiredDeckName(params), force: isForce(params) };
}

export function createImportCliHandler(deps: ImportCliDeps): CliHandler {
  const yaml = deps.yaml ?? obsidianYamlEngine;
  return async (params) => {
    const format = requestedFormat(params);
    const options = requestOptions(params);
    const request = await buildImportRequest(
      deps.anki,
      deps.vault,
      deps.settings,
      options,
    );
    return isDryRun(params)
      ? previewImport(deps, request, options.force, format, yaml)
      : runImport(deps, request, format, yaml);
  };
}
