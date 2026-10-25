import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import { deckNameIndex, type DeckNameIndex } from "src/services/vault/paths";
import {
  collectVaultScan,
  isNoteIdDuplicated,
  type VaultScan,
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
  mediaAllocator: MediaNameAllocator;
  packFor: (modelName: string) => Promise<NotePack | undefined>;
  scan: VaultScan;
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
  "deckIndex" | "mediaAllocator" | "packFor" | "scan"
>;

function isNoteIgnored(scope: SyncScope, noteId: number): boolean {
  return !scope.scan.tracked.has(noteId) && scope.scan.ignored.has(noteId);
}

function isNoteDuplicated(scope: SyncScope, noteId: number): boolean {
  return isNoteIdDuplicated(scope.scan.tracked, noteId);
}

export function isNoteSkipped(scope: SyncScope, noteId: number): boolean {
  return (
    scope.scan.invalidIndex.has(noteId) ||
    isNoteIgnored(scope, noteId) ||
    isNoteDuplicated(scope, noteId)
  );
}

export async function createSyncScope(deps: SyncScopeDeps): Promise<SyncScope> {
  const [deckNames, scan] = await Promise.all([
    deps.anki.getDeckNames(),
    collectVaultScan(
      deps.vault,
      deps.settings.ignoredDirectories,
      deps.contentReader,
    ),
  ]);
  return {
    ...deps,
    deckIndex: deckNameIndex(deckNames),
    mediaAllocator: mediaNameAllocator(),
    packFor: cachedPackResolver(deps.vault),
    scan,
  };
}
