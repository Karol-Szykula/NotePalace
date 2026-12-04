import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { normalizeDeckName } from "src/conf/normalize-settings";
import { isDeckNameInScope } from "src/services/commands/sync/deck-scope";
import { blockContentHash } from "src/services/notes/content-hash";
import {
  createNoteFencePattern,
  parseNoteSafely,
  serializeYamlNote,
  type YamlNote,
} from "src/services/notes/document";
import { countNoteFormBlocks } from "src/services/notes/document";
import { deckFolder } from "src/services/vault/paths";
import { extractYamlNoteIds, noteFilesInVault } from "src/services/vault/vault";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

const fillAttempts = 3;

interface BlockIdAssignment {
  hash: string;
  noteId: number;
}

export interface BlockIdFill {
  assignments: BlockIdAssignment[];
  path: string;
  preview: string;
}

interface FilledContent {
  content: string;
  filled: number;
}

function hashCandidates(settings: ISettings): Map<string, number[]> {
  const candidates = new Map<string, number[]>();
  const selectedDeck = normalizeDeckName(settings.deckName);
  for (const [id, record] of Object.entries(settings.noteLifecycle)) {
    if (!isDeckNameInScope(record.lastDeck, selectedDeck)) {
      continue;
    }
    const queue = candidates.get(record.lastHash) ?? [];
    queue.push(Number(id));
    candidates.set(record.lastHash, queue);
  }
  return candidates;
}

interface ClaimedAssignment {
  hash: string;
  note: YamlNote;
  noteId: number;
}

async function claimAssignment(
  match: RegExpExecArray,
  yaml: YamlEngine,
  queues: Map<string, number[]>,
): Promise<ClaimedAssignment | null> {
  const note = parseNoteSafely(match[1] ?? "", yaml);
  if (note === null || note.id !== undefined) {
    return null;
  }
  const hash = await blockContentHash(note);
  const noteId = queues.get(hash)?.shift();
  if (noteId === undefined) {
    return null;
  }
  return { hash, note, noteId };
}

async function assignmentsInContent(
  content: string,
  yaml: YamlEngine,
  candidates: Map<string, number[]>,
): Promise<BlockIdAssignment[]> {
  const pattern = createNoteFencePattern();
  const assignments: BlockIdAssignment[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const claim = await claimAssignment(match, yaml, candidates);
    if (claim === null) {
      continue;
    }
    assignments.push({ hash: claim.hash, noteId: claim.noteId });
  }
  return assignments;
}

interface TrackedNotes {
  contents: Map<string, string>;
  takenIds: Set<number>;
}

async function readTrackedNotes(
  vault: Vault,
  folder: string,
): Promise<TrackedNotes> {
  const contents = new Map<string, string>();
  const takenIds = new Set<number>();
  const files = noteFilesInVault(vault, folder).tracked;
  for (const file of files) {
    const content = await vault.read(file);
    for (const noteId of extractYamlNoteIds(content)) {
      takenIds.add(noteId);
    }
    if (countNoteFormBlocks(content) === 1) {
      contents.set(file.path, content);
    }
  }
  return { contents, takenIds };
}

function freeCandidates(
  candidates: ReadonlyMap<string, number[]>,
  takenIds: ReadonlySet<number>,
): Map<string, number[]> {
  const free = new Map<string, number[]>();
  for (const [hash, noteIds] of candidates) {
    const available = noteIds.filter((noteId) => !takenIds.has(noteId));
    if (available.length > 0) {
      free.set(hash, available);
    }
  }
  return free;
}

async function fillsInContents(
  contents: ReadonlyMap<string, string>,
  candidates: Map<string, number[]>,
  yaml: YamlEngine,
): Promise<BlockIdFill[]> {
  const fills: BlockIdFill[] = [];
  for (const [path, content] of contents) {
    const assignments = await assignmentsInContent(content, yaml, candidates);
    if (assignments.length > 0) {
      const preview = await insertAssignedIds(content, yaml, assignments);
      fills.push({ assignments, path, preview: preview.content });
    }
  }
  return fills;
}

export async function planBlockIdFills(
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<BlockIdFill[]> {
  const candidates = hashCandidates(settings);
  if (candidates.size === 0) {
    return [];
  }
  const { contents, takenIds } = await readTrackedNotes(
    vault,
    deckFolder(settings.deckName),
  );
  return await fillsInContents(
    contents,
    freeCandidates(candidates, takenIds),
    yaml,
  );
}

function assignmentsByHash(
  assignments: readonly BlockIdAssignment[],
): Map<string, number[]> {
  const byHash = new Map<string, number[]>();
  for (const { hash, noteId } of assignments) {
    const queue = byHash.get(hash) ?? [];
    queue.push(noteId);
    byHash.set(hash, queue);
  }
  return byHash;
}

async function insertAssignedIds(
  content: string,
  yaml: YamlEngine,
  assignments: readonly BlockIdAssignment[],
): Promise<FilledContent> {
  const byHash = assignmentsByHash(assignments);
  const pattern = createNoteFencePattern();
  const segments: string[] = [];
  let cursor = 0;
  let filled = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const claim = await claimAssignment(match, yaml, byHash);
    if (claim === null) {
      continue;
    }
    segments.push(
      content.slice(cursor, match.index),
      serializeYamlNote({ ...claim.note, id: claim.noteId }, yaml),
    );
    cursor = match.index + match[0].length;
    filled += 1;
  }
  if (filled === 0) {
    return { content, filled };
  }
  segments.push(content.slice(cursor));
  return { content: segments.join(""), filled };
}

async function applyFill(
  vault: Vault,
  fill: BlockIdFill,
  yaml: YamlEngine,
): Promise<number> {
  const file = vault.getAbstractFileByPath(fill.path);
  if (!(file instanceof TFile)) {
    return 0;
  }
  for (let attempt = 0; attempt < fillAttempts; attempt += 1) {
    const content = await vault.read(file);
    const result = await insertAssignedIds(content, yaml, fill.assignments);
    if (result.content === content) {
      return 0;
    }
    const processed = await vault.process(file, (current) =>
      current === content ? result.content : current,
    );
    if (processed === result.content) {
      return result.filled;
    }
  }
  return 0;
}

export async function applyBlockIdFills(
  vault: Vault,
  fills: readonly BlockIdFill[],
  yaml: YamlEngine = obsidianYamlEngine,
  signal?: AbortSignal,
): Promise<number> {
  let filled = 0;
  for (const fill of fills) {
    if (signal?.aborted === true) {
      break;
    }
    filled += await applyFill(vault, fill, yaml);
  }
  return filled;
}

export async function fillMissingBlockIds(
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<number> {
  const fills = await planBlockIdFills(vault, settings, yaml);
  return applyBlockIdFills(vault, fills, yaml);
}
