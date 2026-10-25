import type { TFile, Vault } from "obsidian";
import {
  countNoteFormBlocks,
  createNoteFencePattern,
  parseNoteSafely,
  type YamlNote,
} from "src/services/notes/document";
import {
  addNoteOccurrence,
  deckForPath,
  duplicateNoteIds,
  isIgnoredPath,
  type DuplicateNoteId,
  type InvalidVaultFile,
  type VaultNoteIndex,
} from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";

export interface BlockScan {
  duplicates: DuplicateNoteId[];
  invalidFiles: InvalidVaultFile[];
  invalidIds: Set<number>;
  locations: BlockLocation[];
  unreadable: number;
}

export interface BlockLocation {
  block: YamlNote;
  deckName: string;
  end: number;
  file: TFile;
  start: number;
}

function recordInvalidFile(
  invalidIndex: VaultNoteIndex,
  file: TFile,
  scanned: FileScan,
): InvalidVaultFile {
  for (const location of scanned.locations) {
    const noteId = location.block.id;
    if (noteId !== undefined) {
      addNoteOccurrence(invalidIndex, noteId, file.path);
    }
  }
  return { blocks: scanned.blocks, path: file.path };
}

export async function scanVaultBlocks(
  vault: Vault,
  ignoredDirectories: string,
  yaml: YamlEngine,
  isFileIncluded: (file: TFile) => boolean = () => true,
): Promise<BlockScan> {
  const locations: BlockLocation[] = [];
  const invalidFiles: InvalidVaultFile[] = [];
  const invalidIndex: VaultNoteIndex = new Map();
  let unreadable = 0;
  for (const file of vault.getMarkdownFiles()) {
    if (!isFileIncluded(file) || isIgnoredPath(file.path, ignoredDirectories)) {
      continue;
    }
    const scanned = await scanFileBlocks(vault, file, yaml);
    if (scanned.blocks > 1) {
      invalidFiles.push(recordInvalidFile(invalidIndex, file, scanned));
      continue;
    }
    locations.push(...scanned.locations);
    unreadable += scanned.unreadable;
  }
  return {
    duplicates: duplicatesFor(locations),
    invalidFiles,
    invalidIds: new Set(invalidIndex.keys()),
    locations,
    unreadable,
  };
}

interface FileScan {
  blocks: number;
  locations: BlockLocation[];
  unreadable: number;
}

function duplicatesFor(locations: readonly BlockLocation[]): DuplicateNoteId[] {
  const index: VaultNoteIndex = new Map();
  for (const location of locations) {
    const noteId = location.block.id;
    if (noteId !== undefined) {
      addNoteOccurrence(index, noteId, location.file.path);
    }
  }
  return duplicateNoteIds(index);
}

async function scanFileBlocks(
  vault: Vault,
  file: TFile,
  yaml: YamlEngine,
): Promise<FileScan> {
  const content = await vault.read(file);
  const deckName = deckForPath(file.path);
  const pattern = createNoteFencePattern();
  const locations: BlockLocation[] = [];
  let unreadable = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const location = tryParseBlock(
      match,
      pattern.lastIndex,
      deckName,
      file,
      yaml,
    );
    if (location === null) {
      unreadable += 1;
    } else {
      locations.push(location);
    }
  }
  return { blocks: countNoteFormBlocks(content), locations, unreadable };
}

function tryParseBlock(
  match: RegExpExecArray,
  end: number,
  deckName: string,
  file: TFile,
  yaml: YamlEngine,
): BlockLocation | null {
  const block = parseNoteSafely(match[1] ?? "", yaml);
  return block === null
    ? null
    : { block, deckName, end, file, start: match.index };
}

export function indexedBlockIds(locations: BlockLocation[]): number[] {
  return [
    ...new Set(
      locations
        .map((location) => location.block.id)
        .filter((id): id is number => id !== undefined),
    ),
  ];
}
