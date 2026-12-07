import type { TFile } from "obsidian";
import {
  draftNote,
  recordSyncedBaselines,
  type ExportDraft,
} from "src/services/commands/push";
import {
  applyBlockIdFills,
  type BlockIdFill,
} from "src/services/commands/sync/fill";
import {
  deckReportFor,
  type PlannedOperations,
} from "src/services/commands/sync/operations";
import type {
  SyncApplyScope,
  SyncScope,
} from "src/services/commands/sync/scope";
import { recordBlockedExport } from "src/services/commands/sync/scan";
import { parseYamlNotes, type YamlNote } from "src/services/notes/document";
import { deckFolder, resolveDeckName } from "src/services/vault/paths";
import { deckForPath, noteFilesInVault } from "src/services/vault/vault";

function exportFiles(scope: SyncScope): TFile[] {
  const invalid = new Set(scope.scan.invalidFiles.map((file) => file.path));
  return noteFilesInVault(
    scope.vault,
    deckFolder(scope.settings.deckName),
  ).tracked.filter((file) => !invalid.has(file.path));
}

async function readExportFile(scope: SyncScope, file: TFile): Promise<string> {
  return scope.contentReader === undefined
    ? await scope.vault.read(file)
    : await scope.contentReader(file);
}

function exportDeckName(scope: SyncScope, file: TFile): string {
  return resolveDeckName(
    scope.deckIndex,
    deckForPath(file.path, scope.settings.deckName),
  );
}

async function planBlockExport(
  scope: SyncScope,
  operations: PlannedOperations,
  file: TFile,
  block: YamlNote,
): Promise<void> {
  const deckName = exportDeckName(scope, file);
  const report = deckReportFor(operations, deckName);
  const pack = await scope.packFor(block.model);
  if (pack === undefined) {
    recordBlockedExport(operations.blocked, block, file.path);
    report.skippedUnmapped += 1;
    return;
  }
  const draft = await draftNote({
    allocator: scope.mediaAllocator,
    cards: [],
    noteId: undefined,
    pack,
    target: { block, deckName, file },
    vault: scope.vault,
  });
  operations.exports.push({
    file: file.path,
    front: block.front,
    hash: draft.hash,
    mediaHash: draft.mediaHash,
    note: draft.note,
  });
  report.exported += 1;
}

async function planFileExports(
  scope: SyncScope,
  operations: PlannedOperations,
  file: TFile,
): Promise<void> {
  const blocks = parseYamlNotes(await readExportFile(scope, file), scope.yaml);
  for (const block of blocks) {
    if (block.id === undefined) {
      await planBlockExport(scope, operations, file, block);
    }
  }
}

export async function planExports(
  scope: SyncScope,
  operations: PlannedOperations,
): Promise<void> {
  for (const file of exportFiles(scope)) {
    await planFileExports(scope, operations, file);
  }
}

async function ensureExportDeck(
  scope: SyncApplyScope,
  deckName: string,
  createdDecks: Set<string>,
): Promise<void> {
  if (createdDecks.has(deckName)) {
    return;
  }
  await scope.anki.createDeck(deckName);
  createdDecks.add(deckName);
}

async function createExportNote(
  scope: SyncApplyScope,
  item: ExportDraft,
): Promise<number> {
  if (item.note.getMedias().length > 0) {
    await scope.anki.storeMediaFiles([item.note]);
  }
  const [noteId] = await scope.anki.addNotes([item.note]);
  if (noteId === undefined || !Number.isInteger(noteId) || noteId <= 0) {
    throw new Error(`Anki did not create the note for "${item.file}".`);
  }
  return noteId;
}

async function persistExport(
  scope: SyncApplyScope,
  item: ExportDraft,
  noteId: number,
): Promise<void> {
  item.note.noteId = noteId;
  await recordSyncedBaselines(scope.anki, scope.settings, [
    {
      deck: item.note.deckName,
      hash: item.hash,
      mediaHash: item.mediaHash,
      noteId,
    },
  ]);
  const fill: BlockIdFill = {
    assignments: [{ hash: item.hash, noteId }],
    path: item.file,
    preview: "",
  };
  if ((await applyBlockIdFills(scope.vault, [fill], scope.yaml)) !== 1) {
    throw new Error(`Could not write the note id into "${item.file}".`);
  }
}

async function applyExport(
  scope: SyncApplyScope,
  item: ExportDraft,
  createdDecks: Set<string>,
): Promise<void> {
  await ensureExportDeck(scope, item.note.deckName, createdDecks);
  const noteId = await createExportNote(scope, item);
  await persistExport(scope, item, noteId);
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

export async function applyExports(
  scope: SyncApplyScope,
  exports: readonly ExportDraft[],
  signal?: AbortSignal,
  onApplied?: (item: ExportDraft) => void,
): Promise<readonly ExportDraft[]> {
  if (isAborted(signal)) {
    return [];
  }
  const applied: ExportDraft[] = [];
  const createdDecks = new Set<string>();
  for (const item of exports) {
    if (isAborted(signal)) {
      break;
    }
    await applyExport(scope, item, createdDecks);
    applied.push(item);
    onApplied?.(item);
  }
  return applied;
}
