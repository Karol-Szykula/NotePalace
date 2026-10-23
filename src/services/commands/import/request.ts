import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { t } from "src/i18n";
import { CliError } from "src/services/commands/cli";
import type { Anki } from "src/services/anki/anki";
import { fetchDeckNotes } from "src/services/anki/read";
import {
  buildImportExecutionRequest,
  type ExecuteImportRequest,
} from "src/services/commands/import/contract";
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

function decisionsFor(notes: AnkiNoteInfo[]): Record<number, boolean> {
  const decisions: Record<number, boolean> = {};
  for (const note of notes) {
    decisions[note.noteId] = true;
  }
  return decisions;
}

async function resolvedDeckName(
  anki: Anki,
  requested: string,
): Promise<string> {
  const deckName = existingDeckName(await anki.getDeckNames(), requested);
  if (deckName === null) {
    throw new CliError(
      "deck_not_found",
      t("cli.import.deckNotFound", { deck: requested }),
    );
  }
  return deckName;
}

export async function buildImportRequest(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  options: BuildImportRequestOptions,
): Promise<ExecuteImportRequest> {
  const deckName = await resolvedDeckName(anki, options.deckName);
  const [notes, vaultNoteIndex] = await Promise.all([
    fetchDeckNotes(anki, deckName),
    collectVaultNoteIndex(vault, settings.ignoredDirectories),
  ]);
  return buildImportExecutionRequest({
    ankiWinsNoteIds: options.force ? notes.map((note) => note.noteId) : [],
    decisions: decisionsFor(notes),
    deckName,
    fieldMappings: initialFieldMappingsFor(
      deckModelsFor(notes),
      settings.fieldMappings,
    ),
    noteLifecycle: settings.noteLifecycle,
    notes,
    targetFolder: "",
    vaultNoteIndex,
  });
}
