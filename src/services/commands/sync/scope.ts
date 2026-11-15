import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { Anki } from "src/services/anki/anki";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import { deckNameIndex, type DeckNameIndex } from "src/services/vault/paths";
import {
  collectVaultScan,
  isNoteIdDuplicated,
  type ScanProgress,
  type VaultScan,
} from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";
import type { MediaCache } from "src/services/anki/media";
import {
  mediaFilesByName,
  mediaNameAllocator,
  type MediaNameAllocator,
} from "src/services/vault/media";

export interface SyncScope {
  anki: Anki;
  contentReader?: ((file: TFile) => Promise<string>) | undefined;
  deckIndex: DeckNameIndex;
  mediaAllocator: MediaNameAllocator;
  mediaCache: MediaCache;
  mediaDigests: { anki: Map<string, string>; vault: Map<string, string> };
  mediaIndex: Map<string, TFile>;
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

export type SyncScopeInput = Omit<
  SyncScope,
  | "deckIndex"
  | "mediaAllocator"
  | "mediaCache"
  | "mediaDigests"
  | "mediaIndex"
  | "packFor"
  | "scan"
> & {
  readonly onScanned?: ScanProgress | undefined;
};

function isNoteOutsideRoot(scope: SyncScope, noteId: number): boolean {
  return !scope.scan.tracked.has(noteId) && scope.scan.outsideRoot.has(noteId);
}

function isNoteDuplicated(scope: SyncScope, noteId: number): boolean {
  return isNoteIdDuplicated(scope.scan.tracked, noteId);
}

export function isNoteSkipped(scope: SyncScope, noteId: number): boolean {
  return (
    scope.scan.invalidIndex.has(noteId) ||
    isNoteOutsideRoot(scope, noteId) ||
    isNoteDuplicated(scope, noteId)
  );
}

export async function createSyncScope(
  deps: SyncScopeInput,
): Promise<SyncScope> {
  const { onScanned, ...rest } = deps;
  const [deckNames, scan] = await Promise.all([
    deps.anki.getDeckNames(),
    collectVaultScan(
      deps.vault,
      deps.settings.rootFolder,
      deps.contentReader,
      onScanned,
    ),
  ]);
  return {
    ...rest,
    deckIndex: deckNameIndex(deckNames),
    mediaAllocator: mediaNameAllocator(),
    mediaCache: new Map(),
    mediaDigests: { anki: new Map(), vault: new Map() },
    mediaIndex: mediaFilesByName(deps.vault),
    packFor: cachedPackResolver(deps.vault),
    scan,
  };
}
