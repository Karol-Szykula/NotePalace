import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import {
  recordSyncedBaselines,
  type SyncedBaseline,
} from "src/services/commands/push";
import {
  classifyVaultBlock,
  scanVaultBlocks,
} from "src/services/commands/export/scan";
import { planExport, type ExportPlan } from "src/services/commands/export/plan";
import {
  assurePlannedModels,
  createPlannedNotes,
  pushPlannedNotes,
  uploadPlannedMedia,
  writeBackIds,
} from "src/services/commands/export/apply";
import type {
  ExportReport,
  ExecuteExportRequest,
} from "src/services/commands/export/contract";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export { classifyVaultBlock, scanVaultBlocks };
export type { ExecuteExportRequest, ExportReport };

function syncedBaselines(plan: ExportPlan): SyncedBaseline[] {
  return [
    ...plan.synced,
    ...plan.enrollments.map(({ hash, noteId }) => ({ hash, noteId })),
  ];
}

export async function applyExportPlan(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  plan: ExportPlan,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<ExportReport> {
  plan.report.created = 0;
  plan.report.updated = 0;
  await assurePlannedModels(anki, plan);
  await uploadPlannedMedia(anki, plan);
  await createPlannedNotes(anki, plan);
  await pushPlannedNotes(anki, plan);
  await recordSyncedBaselines(anki, settings, syncedBaselines(plan));
  await writeBackIds(vault, plan.idWrites, yaml);
  return plan.report;
}

export async function executeExport(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  request: ExecuteExportRequest,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<ExportReport> {
  const scan = await scanVaultBlocks(vault, request.ignoredDirectories, yaml);
  const plan = await planExport(anki, vault, settings, scan, request);
  return await applyExportPlan(anki, vault, settings, plan, yaml);
}
