import { TFile, type App } from "obsidian";
import { parseYamlNotes } from "src/services/notes/document";
import { normalizeNoteText } from "src/services/notes/text";
import { deckForPath, isOutsideRoot } from "src/services/vault/vault";

export interface NoteScope {
  readonly deckName: string;
  readonly filePath: string;
  readonly noteId: number | undefined;
  readonly query: string;
}

const scopeQueryMaxLength = 80;

export async function activeNoteScope(
  app: App,
  rootFolder = "",
): Promise<NoteScope | null> {
  const file = app.workspace.getActiveFile();
  if (!(file instanceof TFile) || file.extension !== "md") {
    return null;
  }
  if (isOutsideRoot(file.path, rootFolder)) {
    return null;
  }
  const [note] = parseYamlNotes(await app.vault.cachedRead(file));
  if (note === undefined) {
    return null;
  }
  return {
    deckName: deckForPath(file.path, rootFolder),
    filePath: file.path,
    noteId: note.id,
    query: normalizeNoteText(note.front).slice(0, scopeQueryMaxLength),
  };
}
