import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import type { ImportExecutionReport } from "src/services/commands/import/contract";
import { executeImport } from "src/services/commands/import/deck";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import {
  pushNotesToAnki,
  recordSyncedBaselines,
  type PushedNote,
  type SyncedBaseline,
} from "src/services/commands/push";
import type { YamlEngine } from "src/services/yaml-engine";
import type { PlannedDeck } from "src/services/commands/sync/plan-deck";

export interface DeckApplyScope {
  anki: Anki;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

function recordSnapshot(
  settings: ISettings,
  snapshot: PlannedDeck["snapshot"],
): void {
  settings.deckImportSnapshots[snapshot.deckName] = {
    ...snapshot,
    importedAt: Date.now(),
  };
}

function baselinesFor(pushes: readonly PushedNote[]): SyncedBaseline[] {
  return pushes.map((pushed) => ({
    hash: pushed.hash,
    noteId: pushed.source.noteId,
  }));
}

async function applyPushes(
  scope: DeckApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  recordSnapshot(scope.settings, planned.snapshot);
  await pushNotesToAnki(scope.anki, planned.pushes);
  await recordSyncedBaselines(
    scope.anki,
    scope.settings,
    baselinesFor(planned.pushes),
  );
}

function recordImportReport(
  settings: ISettings,
  report: ImportExecutionReport,
): void {
  for (const [id, mod] of Object.entries(report.syncedNotes)) {
    const noteId = Number(id);
    settings.noteLifecycle[noteId] = syncedCleanRecord(
      mod,
      report.syncedHashes[noteId] ?? "",
      Date.now(),
    );
  }
}

async function applyImport(
  scope: DeckApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  if (planned.importRequest === null) {
    return;
  }
  const report = await executeImport(
    scope.anki,
    scope.vault,
    planned.importRequest,
    scope.yaml,
  );
  recordImportReport(scope.settings, report);
  recordSnapshot(scope.settings, planned.snapshot);
}

export async function applyDeck(
  scope: DeckApplyScope,
  planned: PlannedDeck,
): Promise<void> {
  await applyPushes(scope, planned);
  await applyImport(scope, planned);
}
