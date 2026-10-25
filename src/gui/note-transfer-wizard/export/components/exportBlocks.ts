import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { Anki } from "src/services/anki/anki";
import { fetchNotesByIdMap } from "src/services/anki/read";
import { scanVaultBlocks } from "src/services/commands/export/deck";
import { indexedBlockIds } from "src/services/commands/export/scan";
import type { YamlNote } from "src/services/notes/document";
import {
  classifyVaultBlock,
  notePreviewStatusFor,
} from "src/services/notes/lifecycle";
import type {
  NoteLifecycleRecord,
  NoteLifecycleStatus,
  NotePreviewStatus,
} from "src/services/notes/lifecycle";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
} from "src/services/vault/vault";
import { deckForPath } from "src/services/vault/vault";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import type { Vault } from "obsidian";

export interface ExportableBlock {
  readonly block: YamlNote;
  readonly deckName: string;
  readonly filePath: string;
  readonly isDuplicated: boolean;
  readonly previewStatus: NotePreviewStatus;
  readonly rowKey: number;
  readonly status: NoteLifecycleStatus;
}

type VaultBlockLocation = Awaited<
  ReturnType<typeof scanVaultBlocks>
>["locations"][number];

function exportableRowKey(blockId: number | undefined, index: number): number {
  return blockId ?? -(index + 1);
}

async function classifyBlocks(
  inDeck: VaultBlockLocation[],
  ankiNotes: Map<number, AnkiNoteInfo>,
  noteLifecycle: Record<number, NoteLifecycleRecord>,
  duplicatedIds: ReadonlySet<number>,
  onProgress: (current: number, total: number) => void,
): Promise<ExportableBlock[]> {
  const items: ExportableBlock[] = [];
  for (const [index, location] of inDeck.entries()) {
    const id = location.block.id;
    const status = await classifyVaultBlock(
      location.block,
      id === undefined ? undefined : ankiNotes.get(id),
      id === undefined ? undefined : noteLifecycle[id],
    );
    items.push({
      block: location.block,
      deckName: location.deckName,
      filePath: location.file.path,
      isDuplicated: id !== undefined && duplicatedIds.has(id),
      previewStatus: notePreviewStatusFor(status),
      rowKey: exportableRowKey(id, index),
      status,
    });
    onProgress(index + 1, inDeck.length);
  }
  return items;
}

interface FetchExportBlocksParams {
  readonly anki: Anki;
  readonly deckName: string;
  readonly ignoredDirectories: string;
  readonly noteLifecycle: Record<number, NoteLifecycleRecord>;
  readonly onProgress: (current: number, total: number) => void;
  readonly vault: Vault;
}

interface ExportBlocks {
  blocks: ExportableBlock[];
  duplicates: DuplicateNoteId[];
  invalidFiles: InvalidVaultFile[];
}

export async function fetchExportBlocks(
  params: FetchExportBlocksParams,
): Promise<ExportBlocks> {
  const scan = await scanVaultBlocks(
    params.vault,
    params.ignoredDirectories,
    obsidianYamlEngine,
  );
  const inDeck = scan.locations.filter(
    (location) => location.deckName === params.deckName,
  );
  params.onProgress(0, inDeck.length);
  const ankiNotes = await fetchNotesByIdMap(
    params.anki,
    indexedBlockIds(inDeck),
  );
  const blocks = await classifyBlocks(
    inDeck,
    ankiNotes,
    params.noteLifecycle,
    new Set(scan.duplicates.map((duplicate) => duplicate.noteId)),
    params.onProgress,
  );
  return {
    blocks,
    duplicates: scan.duplicates,
    invalidFiles: scan.invalidFiles.filter(
      (file) => deckForPath(file.path) === params.deckName,
    ),
  };
}
