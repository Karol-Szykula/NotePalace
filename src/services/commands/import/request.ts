import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import { fetchDeckNotes } from "src/services/anki/read";
import type { ExecuteImportRequest } from "src/services/commands/import/contract";
import {
  deckModelsFor,
  initialFieldMappingsFor,
} from "src/services/notes/fields";
import { existingDeckName } from "src/services/vault/paths";
import { collectVaultNoteIndex } from "src/services/vault/vault";

export interface BuildImportRequestOptions {
  deckName: string;
  force: boolean;
}

export async function buildImportRequest(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  options: BuildImportRequestOptions,
): Promise<ExecuteImportRequest> {
  const deckName = existingDeckName(
    await anki.getDeckNames(),
    options.deckName,
  );
  if (deckName === null) {
    throw new Error(t("cli.import.deckNotFound", { deck: options.deckName }));
  }
  const [notes, vaultNoteIndex] = await Promise.all([
    fetchDeckNotes(anki, deckName),
    collectVaultNoteIndex(vault),
  ]);
  const decisions: Record<number, boolean> = {};
  for (const note of notes) {
    decisions[note.noteId] = true;
  }
  return {
    ankiWinsNoteIds: options.force ? notes.map((note) => note.noteId) : [],
    decisions,
    deckName,
    fieldMappings: initialFieldMappingsFor(
      deckModelsFor(notes),
      settings.fieldMappings,
    ),
    noteLifecycle: settings.noteLifecycle,
    notes,
    previewStatuses: undefined,
    targetFolder: "",
    vaultNoteIndex,
  };
}
