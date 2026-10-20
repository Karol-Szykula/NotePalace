import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import { fillMissingBlockIds } from "src/services/commands/sync/fill";
import { applySync } from "src/services/commands/sync/apply";
import { planSync } from "src/services/commands/sync/plan";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  formatSyncReport,
  type SyncReport,
} from "src/services/commands/sync/report";

export { fillMissingBlockIds, formatSyncReport };
export { applySync, planSync };
export type { SyncPlan, SyncReport };

export async function executeSync(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<SyncReport> {
  const plan = await planSync(anki, vault, settings, yaml);
  return applySync({ anki, settings, vault, yaml }, plan);
}
