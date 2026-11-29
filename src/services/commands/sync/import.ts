import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import type { ISettings } from "src/conf/settings";
import type { YamlNoteFields } from "src/services/notes/fields";
import { computeContentHash } from "src/services/notes/content-hash";
import {
  combineMediaDigests,
  type MediaDigest,
} from "src/services/notes/media-hash";
import {
  serializeYamlNote,
  yamlNoteFileName,
} from "src/services/notes/document";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import {
  deckAttachmentsFolder,
  importDeckMedia,
  mediaFilesByName,
  rewriteMarkdownMediaReferences,
  vaultMediaDigests,
} from "src/services/vault/media";
import { deckFolder, uniquePath } from "src/services/vault/paths";
import { ensureFolderExists } from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";

export interface PlannedImport {
  readonly deckName: string;
  readonly fields: YamlNoteFields;
  readonly mediaNames: readonly string[];
  readonly mod: number;
  readonly model: string;
  readonly noteId: number;
}

export interface ImportWriteScope {
  anki: Anki;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

async function importedFields(
  scope: ImportWriteScope,
  item: PlannedImport,
): Promise<YamlNoteFields> {
  const media = await importDeckMedia(
    scope.anki,
    scope.vault,
    item.deckName,
    [...item.mediaNames],
    scope.settings.rootFolder,
  );
  return {
    back: rewriteMarkdownMediaReferences(item.fields.back, media.written),
    front: rewriteMarkdownMediaReferences(item.fields.front, media.written),
    tags: item.fields.tags,
  };
}

async function importedMediaHash(
  scope: ImportWriteScope,
  item: PlannedImport,
): Promise<string> {
  const digests: MediaDigest[] | null = await vaultMediaDigests(
    {
      byName: mediaFilesByName(scope.vault),
      folder: deckAttachmentsFolder(item.deckName, scope.settings.rootFolder),
      names: item.mediaNames,
      vault: scope.vault,
    },
    new Map(),
  );
  return digests === null ? "" : await combineMediaDigests(digests);
}

async function writeImport(
  scope: ImportWriteScope,
  item: PlannedImport,
  taken: Set<string>,
): Promise<void> {
  const fields = await importedFields(scope, item);
  const folder = deckFolder(item.deckName, scope.settings.rootFolder);
  await ensureFolderExists(scope.vault, folder);
  const fileName = yamlNoteFileName(item.deckName, fields.front, item.noteId);
  const path = await uniquePath(
    folder,
    fileName,
    taken,
    (candidate) => scope.vault.getAbstractFileByPath(candidate) !== null,
  );
  await scope.vault.create(
    path,
    serializeYamlNote(
      {
        back: fields.back,
        extra: {},
        front: fields.front,
        id: item.noteId,
        model: item.model,
        tags: fields.tags,
      },
      scope.yaml,
    ),
  );
  scope.settings.noteLifecycle[item.noteId] = syncedCleanRecord({
    deck: item.deckName,
    hash: await computeContentHash(
      fields.front,
      fields.back,
      fields.tags,
      item.model,
    ),
    mediaHash: await importedMediaHash(scope, item),
    mod: item.mod,
  });
}

export async function applyImports(
  scope: ImportWriteScope,
  imports: readonly PlannedImport[],
  signal?: AbortSignal,
  onApplied?: (item: PlannedImport) => void,
): Promise<readonly PlannedImport[]> {
  const taken = new Set<string>();
  const applied: PlannedImport[] = [];
  for (const item of imports) {
    if (signal?.aborted === true) {
      break;
    }
    await writeImport(scope, item, taken);
    applied.push(item);
    onApplied?.(item);
  }
  return applied;
}
