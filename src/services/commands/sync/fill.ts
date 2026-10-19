import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { blockContentHash } from "src/services/notes/content-hash";
import {
  createNoteFencePattern,
  serializeYamlNote,
  type YamlNote,
} from "src/services/notes/document";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";
import { parseNoteSafely } from "src/services/commands/sync/note-fence";

export interface BlockIdFill {
  content: string;
  filled: number;
  path: string;
}

interface ClaimedBlock {
  end: number;
  text: string;
}

function hashCandidates(settings: ISettings): Map<string, number[]> {
  const candidates = new Map<string, number[]>();
  for (const [id, record] of Object.entries(settings.noteLifecycle)) {
    const queue = candidates.get(record.lastHash) ?? [];
    queue.push(Number(id));
    candidates.set(record.lastHash, queue);
  }
  return candidates;
}

async function claimBlockId(
  note: YamlNote,
  candidates: Map<string, number[]>,
): Promise<YamlNote | null> {
  const hash = await blockContentHash(note);
  const queue = candidates.get(hash);
  if (queue === undefined || queue.length === 0) {
    return null;
  }
  return { ...note, id: queue.shift() as number };
}

async function claimedBlock(
  match: RegExpExecArray,
  yaml: YamlEngine,
  candidates: Map<string, number[]>,
): Promise<ClaimedBlock | null> {
  const note = parseNoteSafely(match[1] ?? "", yaml);
  if (note === null || note.id !== undefined) {
    return null;
  }
  const claimed = await claimBlockId(note, candidates);
  if (claimed === null) {
    return null;
  }
  return {
    end: match.index + match[0].length,
    text: serializeYamlNote(claimed, yaml),
  };
}

async function fillBlockIdsInContent(
  content: string,
  yaml: YamlEngine,
  candidates: Map<string, number[]>,
): Promise<{ content: string; filled: number }> {
  const pattern = createNoteFencePattern();
  const segments: string[] = [];
  let cursor = 0;
  let filled = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const claimed = await claimedBlock(match, yaml, candidates);
    if (claimed === null) {
      continue;
    }
    segments.push(content.slice(cursor, match.index), claimed.text);
    cursor = claimed.end;
    filled += 1;
  }
  if (filled === 0) {
    return { content, filled };
  }
  segments.push(content.slice(cursor));
  return { content: segments.join(""), filled };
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
  const fills: BlockIdFill[] = [];
  for (const file of vault.getMarkdownFiles()) {
    const content = await vault.read(file);
    const result = await fillBlockIdsInContent(content, yaml, candidates);
    if (result.filled > 0) {
      fills.push({ ...result, path: file.path });
    }
  }
  return fills;
}

export async function applyBlockIdFills(
  vault: Vault,
  fills: readonly BlockIdFill[],
): Promise<void> {
  for (const fill of fills) {
    const file = vault.getAbstractFileByPath(fill.path);
    if (file instanceof TFile) {
      await vault.modify(file, fill.content);
    }
  }
}

export async function fillMissingBlockIds(
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<number> {
  const fills = await planBlockIdFills(vault, settings, yaml);
  await applyBlockIdFills(vault, fills);
  return fills.reduce((total, fill) => total + fill.filled, 0);
}
