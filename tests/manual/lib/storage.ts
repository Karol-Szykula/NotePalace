import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { defaultAnkiConnectUrl } from "src/conf/constants";
import { isRecord } from "src/conf/guards";

export type StoredSettings = Record<string, unknown>;

export interface ManualScope {
  ankiDeck: string;
  rootFolder: string;
}

const manualPluginFolder = path.join(".obsidian", "plugins", "notepalace");
const keptSettings = ["ankiConnectPermission", "ankiConnectUrl"] as const;
const vaultKeepEntries = new Set([".git", ".gitignore", ".obsidian"]);
const pluginFiles = ["main.js", "manifest.json", "styles.css"] as const;

export function resolveAnkiConnectUrl(
  stored: StoredSettings,
  override: string | undefined,
): string {
  if (override !== undefined && override.trim() !== "") {
    return override.trim();
  }
  const storedUrl = stored["ankiConnectUrl"];
  return typeof storedUrl === "string" && storedUrl.trim() !== ""
    ? storedUrl.trim()
    : defaultAnkiConnectUrl;
}

export function preparedSettings(
  stored: StoredSettings,
  scope: ManualScope,
): StoredSettings {
  const next: StoredSettings = {};
  for (const key of keptSettings) {
    if (stored[key] !== undefined) {
      next[key] = stored[key];
    }
  }
  next["ankiDeck"] = scope.ankiDeck;
  next["noteLifecycle"] = {};
  next["rootFolder"] = scope.rootFolder;
  return next;
}

export async function wipeVault(vaultDir: string): Promise<string[]> {
  const removed: string[] = [];
  for (const entry of await readdir(vaultDir)) {
    if (vaultKeepEntries.has(entry)) {
      continue;
    }
    await rm(path.join(vaultDir, entry), { force: true, recursive: true });
    removed.push(entry);
  }
  return removed;
}

export async function cleanPluginRuntime(vaultDir: string): Promise<void> {
  const pluginDir = path.join(vaultDir, manualPluginFolder);
  await removeFile(path.join(pluginDir, "manual-state.json"));
  await removeFolder(path.join(pluginDir, "packs"));
  await removeFile(path.join(vaultDir, ".obsidian", "workspace.json"));
  await removeFile(path.join(vaultDir, ".obsidian", "workspace-mobile.json"));
}

export async function assertPluginInstalled(vaultDir: string): Promise<void> {
  for (const file of pluginFiles) {
    if (!(await isFile(path.join(vaultDir, manualPluginFolder, file)))) {
      throw new Error(
        `NotePalace is not installed in ${vaultDir}; run pnpm run dev or copy the build into ${manualPluginFolder}`,
      );
    }
  }
}

export async function readSettings(file: string): Promise<StoredSettings> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as unknown;
    if (!isRecord(parsed)) {
      throw new Error("must hold an object");
    }
    return parsed;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return {};
    }
    const wrapped = new Error(
      `could not read ${file}: ${error instanceof Error ? error.message : String(error)}`,
    ) as Error & { cause: unknown };
    wrapped.cause = error;
    throw wrapped;
  }
}

export function settingsFile(vaultDir: string): string {
  return path.join(vaultDir, manualPluginFolder, "data.json");
}

export async function ensureFolder(folder: string): Promise<void> {
  await mkdir(folder, { recursive: true });
}

export async function writeText(file: string, content: string): Promise<void> {
  await ensureFolder(path.dirname(file));
  await writeFile(file, content);
}

export async function writeJson(file: string, value: unknown): Promise<void> {
  await writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

export async function readTextOrNull(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function isFile(target: string): Promise<boolean> {
  try {
    return (await stat(target)).isFile();
  } catch {
    return false;
  }
}

export async function copyFileIfExists(
  source: string,
  target: string,
): Promise<boolean> {
  const content = await readTextOrNull(source);
  if (content === null) {
    return false;
  }
  await writeText(target, content);
  return true;
}

async function removeFolder(folder: string): Promise<void> {
  await rm(folder, { force: true, recursive: true });
}

async function removeFile(file: string): Promise<void> {
  await rm(file, { force: true });
}

export async function copyBinary(
  source: string,
  target: string,
): Promise<void> {
  await ensureFolder(path.dirname(target));
  await copyFile(source, target);
}
