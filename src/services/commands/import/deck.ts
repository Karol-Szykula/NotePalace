import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import { applyImportPlan } from "src/services/commands/import/apply";
import type {
  ExecuteImportRequest,
  ImportExecutionReport,
} from "src/services/commands/import/contract";
import { planImport } from "src/services/commands/import/plan";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export type {
  ClassifiedNote,
  ExecuteImportRequest,
  ImportExecutionReport,
  NoteSyncState,
} from "src/services/commands/import/contract";
export { isNoteUpdatedSince } from "src/services/commands/import/contract";

export async function executeImport(
  anki: Anki,
  vault: Vault,
  request: ExecuteImportRequest,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<ImportExecutionReport> {
  const plan = await planImport(anki, vault, request, yaml);
  return await applyImportPlan(anki, vault, request, plan, yaml);
}
