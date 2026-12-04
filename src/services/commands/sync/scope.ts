import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { normalizeDeckName } from "src/conf/normalize-settings";
import type { Anki } from "src/services/anki/anki";
import { deckSearchQuery } from "src/services/anki/read";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import {
  deckFolder,
  deckNameIndex,
  type DeckNameIndex,
} from "src/services/vault/paths";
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
import {
  isDeckNameInScope,
  type DeckScope,
} from "src/services/commands/sync/deck-scope";

export interface SyncScope {
  anki: Anki;
  contentReader?: ((file: TFile) => Promise<string>) | undefined;
  deckIndex: DeckNameIndex;
  deckScope: DeckScope | null;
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
  | "deckScope"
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
  const selectedDeck = normalizeDeckName(deps.settings.deckName);
  const [deckNames, scan, selectedDeckIds] = await Promise.all([
    deps.anki.getDeckNames(),
    collectVaultScan(
      deps.vault,
      deckFolder(selectedDeck),
      deps.contentReader,
      onScanned,
    ),
    selectedDeck === ""
      ? Promise.resolve<number[] | null>(null)
      : deps.anki.findNotes(deckSearchQuery(selectedDeck)),
  ]);
  if (
    selectedDeck !== "" &&
    !deckNames.some((deckName) => isDeckNameInScope(deckName, selectedDeck))
  ) {
    throw new Error(`The Anki deck "${selectedDeck}" does not exist.`);
  }
  return {
    ...rest,
    deckIndex: deckNameIndex(deckNames),
    deckScope:
      selectedDeck === ""
        ? null
        : { name: selectedDeck, noteIds: new Set(selectedDeckIds ?? []) },
    mediaAllocator: mediaNameAllocator(),
    mediaCache: new Map(),
    mediaDigests: { anki: new Map(), vault: new Map() },
    mediaIndex: mediaFilesByName(deps.vault),
    packFor: cachedPackResolver(deps.vault),
    scan,
  };
}
