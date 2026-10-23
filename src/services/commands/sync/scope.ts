import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import { deckNameIndex, type DeckNameIndex } from "src/services/vault/paths";
import {
  collectVaultNoteIndex,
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
  "deckIndex" | "index" | "mediaAllocator" | "packFor"
>;

export async function createSyncScope(deps: SyncScopeDeps): Promise<SyncScope> {
  const [deckNames, index] = await Promise.all([
    deps.anki.getDeckNames(),
    collectVaultNoteIndex(deps.vault, deps.contentReader),
  ]);
  return {
    ...deps,
    deckIndex: deckNameIndex(deckNames),
    index,
    mediaAllocator: mediaNameAllocator(),
    packFor: cachedPackResolver(deps.vault),
  };
}
