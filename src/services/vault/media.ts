import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import type { Anki } from "src/services/anki/anki";
import { decodeBase64, mediaHashMaxBytes } from "src/entities/media";
import { digestBytes, type MediaDigest } from "src/services/notes/media-hash";
import { escapeRegExp } from "src/utils";
import { ensureFolderExists } from "src/services/vault/vault";
import { deckSegments, uniquePath } from "src/services/vault/paths";

export type MediaPathMap = Record<string, string>;

export interface DeckMediaResult {
  notImported: string[];
  written: MediaPathMap;
}

export function deckAttachmentsFolder(deckName: string): string {
  return `${deckSegments(deckName).join("/")}/attachments`;
}

export function resolveMediaPath(
  deckName: string,
  filename: string,
  takenPaths: Set<string>,
): Promise<string> {
  return uniquePath(
    deckAttachmentsFolder(deckName),
    filename,
    takenPaths,
    () => false,
  );
}

async function matchesExisting(
  vault: Vault,
  path: string,
  bytes: ArrayBuffer,
): Promise<boolean> {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    return false;
  }
  try {
    return sameBytes(await vault.readBinary(file), bytes);
  } catch {
    return false;
  }
}

function sameBytes(first: ArrayBuffer, second: ArrayBuffer): boolean {
  const a = new Uint8Array(first);
  const b = new Uint8Array(second);
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export async function importDeckMedia(
  anki: Anki,
  vault: Vault,
  deckName: string,
  filenames: string[],
): Promise<DeckMediaResult> {
  const notImported: string[] = [];
  const written: MediaPathMap = {};
  const takenPaths = new Set<string>();
  const folder = deckAttachmentsFolder(deckName);
  let folderReady = false;
  for (const filename of filenames) {
    if (written[filename]) {
      continue;
    }
    const data = await anki.retrieveMediaFile(filename);
    if (!data) {
      notImported.push(filename);
      continue;
    }
    const bytes = decodeBase64(data);
    const existingPath = `${folder}/${filename}`;
    if (await matchesExisting(vault, existingPath, bytes)) {
      takenPaths.add(existingPath);
      written[filename] = existingPath;
      continue;
    }
    if (!folderReady) {
      await ensureFolderExists(vault, folder);
      folderReady = true;
    }
    const targetPath = await uniquePath(
      folder,
      filename,
      takenPaths,
      (candidate) => vault.getAbstractFileByPath(candidate) !== null,
    );
    await vault.createBinary(targetPath, bytes);
    written[filename] = targetPath;
  }
  return { notImported, written };
}

export function rewriteMediaReferences(
  content: string,
  importedPaths: MediaPathMap,
): string {
  let rewritten = content;
  for (const [filename, vaultPath] of Object.entries(importedPaths)) {
    const imagePattern = new RegExp(
      `<img[^>]*src="${escapeRegExp(filename)}"[^>]*>`,
      "g",
    );
    rewritten = rewritten.replace(imagePattern, `![[${vaultPath}]]`);
    rewritten = rewritten
      .split(`[sound:${filename}]`)
      .join(`![[${vaultPath}]]`);
  }
  return rewritten;
}

export function rewriteMarkdownMediaReferences(
  content: string,
  written: MediaPathMap,
): string {
  let result = content;
  for (const [filename, vaultPath] of Object.entries(written)) {
    const link = `![[${vaultPath}]]`;
    result = result.split(`![](<${filename}>)`).join(link);
    result = result.replace(
      new RegExp(`!\\[[^\\]]*\\]\\(${escapeRegExp(filename)}\\)`, "g"),
      link,
    );
    result = result.split(`[sound:${filename}]`).join(link);
  }
  return result;
}

export interface MediaNameAllocator {
  allocate(sourcePath: string, basename: string): string;
}

function uniqueMediaName(basename: string, taken: Set<string>): string {
  if (!taken.has(basename)) {
    return basename;
  }
  const dot = basename.lastIndexOf(".");
  const stem = dot <= 0 ? basename : basename.slice(0, dot);
  const extension = dot <= 0 ? "" : basename.slice(dot);
  let suffix = 1;
  let candidate = `${stem}-${suffix}${extension}`;
  while (taken.has(candidate)) {
    suffix += 1;
    candidate = `${stem}-${suffix}${extension}`;
  }
  return candidate;
}

export function mediaNameAllocator(): MediaNameAllocator {
  const bySource = new Map<string, string>();
  const taken = new Set<string>();
  return {
    allocate(sourcePath, basename) {
      const existing = bySource.get(sourcePath);
      if (existing !== undefined) {
        return existing;
      }
      const name = uniqueMediaName(basename, taken);
      bySource.set(sourcePath, name);
      taken.add(name);
      return name;
    },
  };
}

export function mediaFilesByName(vault: Vault): Map<string, TFile> {
  const byName = new Map<string, TFile>();
  for (const file of vault.getFiles()) {
    if (!byName.has(file.name)) {
      byName.set(file.name, file);
    }
  }
  return byName;
}

export interface MediaLookup {
  readonly byName: ReadonlyMap<string, TFile>;
  readonly folder: string;
  readonly names: readonly string[];
  readonly vault: Vault;
}

export async function vaultMediaDigests(
  lookup: MediaLookup,
  cache: Map<string, string>,
): Promise<MediaDigest[] | null> {
  const { byName, folder, names, vault } = lookup;
  const digests: MediaDigest[] = [];
  for (const name of names) {
    const found =
      vault.getAbstractFileByPath(`${folder}/${name}`) ?? byName.get(name);
    if (!(found instanceof TFile)) {
      return null;
    }
    const cached = cache.get(found.path);
    if (cached !== undefined) {
      digests.push({ digest: cached, name });
      continue;
    }
    if (found.stat.size > mediaHashMaxBytes) {
      return null;
    }
    const digest = await digestBytes(await vault.readBinary(found));
    cache.set(found.path, digest);
    digests.push({ digest, name });
  }
  return digests;
}
