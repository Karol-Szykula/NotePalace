import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type {
  ExecuteImportRequest,
  ImportExecutionReport,
} from "src/services/commands/import/contract";
import { planImport } from "src/services/commands/import/plan";
import { writePlannedFolders } from "src/services/commands/import/write";
import { importDeckMedia } from "src/services/vault/media";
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
  const media = await importDeckMedia(
    anki,
    vault,
    request.deckName,
    plan.media,
  );
  plan.report.created = 0;
  plan.report.overwritten = 0;
  plan.report.mediaFiles = Object.keys(media.written).length;
  plan.report.mediaNotImported = media.notImported.length;
  const total = [...plan.byFolder.values()].reduce(
    (count, items) => count + items.length,
    0,
  );
  await writePlannedFolders(
    {
      importedPaths: media.written,
      report: plan.report,
      request,
      takenPaths: new Set(),
      vault,
      yaml,
    },
    plan.byFolder,
    total,
  );
  return plan.report;
}
