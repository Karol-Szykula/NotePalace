import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { FieldMapping } from "src/entities/field-mapping";
import { mergeFieldMappings } from "src/entities/field-mapping";
import { noteShapeFor } from "src/entities/note-shapes";
import { logger } from "src/services/logger";
import type { ImportExecutionReport } from "src/services/commands/import/contract";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import {
  builtInPackFor,
  notePackVersion,
  savePack,
} from "src/services/notes/packs";

export interface CompleteImportParams {
  fieldMappings: Record<string, FieldMapping>;
  report: ImportExecutionReport;
  saveSettings: () => Promise<void>;
  selectedDeckName: string;
  settings: ISettings;
  vault: Vault;
}

async function saveModelPacksFor(
  vault: Vault,
  fieldMappings: Record<string, FieldMapping>,
): Promise<void> {
  const saves = Object.entries(fieldMappings)
    .filter(([modelName]) => builtInPackFor(modelName) === undefined)
    .map(([modelName, mapping]) =>
      savePack(vault, {
        formTemplate: noteShapeFor(modelName),
        mapping,
        modelName,
        packVersion: notePackVersion,
      }),
    );
  try {
    await Promise.all(saves);
  } catch (error: unknown) {
    logger.error("saving settings failed", error);
  }
}

export async function completeImport({
  fieldMappings,
  report,
  saveSettings,
  selectedDeckName,
  settings,
  vault,
}: CompleteImportParams): Promise<void> {
  for (const [id, mod] of Object.entries(report.syncedNotes)) {
    const noteId = Number(id);
    settings.noteLifecycle[noteId] = syncedCleanRecord(
      mod,
      report.syncedHashes[noteId] ?? "",
      Date.now(),
    );
  }
  settings.deckImportSnapshots = {
    ...settings.deckImportSnapshots,
    [selectedDeckName]: {
      deckName: selectedDeckName,
      fieldMappings,
      importedAt: Date.now(),
    },
  };
  settings.fieldMappings = mergeFieldMappings(
    settings.fieldMappings,
    fieldMappings,
  );
  const packs = saveModelPacksFor(vault, fieldMappings);
  await saveSettings();
  await packs;
}
