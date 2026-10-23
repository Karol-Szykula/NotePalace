import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import { deckNameIndex, type DeckNameIndex } from "src/services/vault/paths";
import {
  collectVaultNoteIndexes,
  type VaultNoteIndex,
} from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";
import {
  mediaNameAllocator,
  type MediaNameAllocator,
} from "src/services/commands/push";

export interface SyncScope {
  anki: Anki;
  contentReader?: ((file: TFile) => Promise<string>) | undefined;
  deckIndex: DeckNameIndex;
  ignoredIndex: VaultNoteIndex;
  index: VaultNoteIndex;
  mediaAllocator: MediaNameAllocator;
  packFor: (modelName: string) => Promise<NotePack | undefined>;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

export interface SyncApplyScope {
  anki: Anki;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

export type SyncScopeDeps = Omit<
  SyncScope,
  "deckIndex" | "ignoredIndex" | "index" | "mediaAllocator" | "packFor"
>;

export function isNoteIgnored(scope: SyncScope, noteId: number): boolean {
  return !scope.index.has(noteId) && scope.ignoredIndex.has(noteId);
}

export async function createSyncScope(deps: SyncScopeDeps): Promise<SyncScope> {
  const [deckNames, indexes] = await Promise.all([
    deps.anki.getDeckNames(),
    collectVaultNoteIndexes(
      deps.vault,
      deps.settings.ignoredDirectories,
      deps.contentReader,
    ),
  ]);
  return {
    ...deps,
    deckIndex: deckNameIndex(deckNames),
    ignoredIndex: indexes.ignored,
    index: indexes.tracked,
    mediaAllocator: mediaNameAllocator(),
    packFor: cachedPackResolver(deps.vault),
  };
}
