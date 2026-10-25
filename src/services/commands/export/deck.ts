import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import {
  recordSyncedBaselines,
  type SyncedBaseline,
} from "src/services/commands/push";
import { scanExportScope } from "src/services/commands/export/request";
import { scanVaultBlocks } from "src/services/commands/export/scan";
import { planExport, type ExportPlan } from "src/services/commands/export/plan";
import {
  assurePlannedModels,
  createPlannedNotes,
  ensurePlannedDecks,
  pushPlannedNotes,
  reportEnrollments,
  uploadPlannedMedia,
  writeBackIds,
} from "src/services/commands/export/apply";
import type {
  ExportReport,
  ExecuteExportRequest,
} from "src/services/commands/export/contract";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export { scanVaultBlocks };
export type { ExecuteExportRequest, ExportReport };

function syncedBaselines(plan: ExportPlan): SyncedBaseline[] {
  return [
    ...plan.synced,
    ...plan.enrollments.map(({ hash, noteId }) => ({ hash, noteId })),
  ];
}

function appliedPlanFor(plan: ExportPlan): ExportPlan {
  return {
    ...plan,
    creates: [...plan.creates],
    idWrites: [...plan.idWrites],
    report: { ...plan.report, created: 0, exported: [], updated: 0 },
    synced: [...plan.synced],
  };
}

export async function applyExportPlan(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  plan: ExportPlan,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<ExportReport> {
  const appliedPlan = appliedPlanFor(plan);
  await assurePlannedModels(anki, appliedPlan);
  await ensurePlannedDecks(anki, appliedPlan);
  await uploadPlannedMedia(anki, appliedPlan);
  await createPlannedNotes(anki, appliedPlan);
  await pushPlannedNotes(anki, appliedPlan);
  await recordSyncedBaselines(anki, settings, syncedBaselines(appliedPlan));
  await writeBackIds(vault, appliedPlan.idWrites, yaml);
  reportEnrollments(appliedPlan);
  return appliedPlan.report;
}

export async function executeExport(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  request: ExecuteExportRequest,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<ExportReport> {
  const scan = await scanExportScope(
    vault,
    request.ignoredDirectories,
    request.scope,
    yaml,
  );
  const plan = await planExport(anki, vault, settings, scan, request);
  return await applyExportPlan(anki, vault, settings, plan, yaml);
}
