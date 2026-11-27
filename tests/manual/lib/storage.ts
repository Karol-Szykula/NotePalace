import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { isRecord } from "src/conf/guards";
import { defaultAnkiConnectUrl } from "src/conf/constants";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle-records";

export type StoredSettings = Record<string, unknown>;

export interface MergeSettingsParams {
  ankiDeck: string;
  manualDecks: ReadonlySet<string>;
  manualNoteIds: ReadonlySet<number>;
  records: Record<number, NoteLifecycleRecord>;
  rootFolder: string;
  stored: StoredSettings;
}

export interface MergeSettingsResult {
  next: StoredSettings;
  preservedRecordIds: string[];
}

export const manualStateVersion = 1;

export interface ManualStateNote {
  ankiMod?: number;
  hasAnki: boolean;
  hasVault: boolean;
  id: number;
  key: string;
  media: readonly string[];
  path: string | null;
  record?: NoteLifecycleRecord;
}

export interface ManualState {
  decks: readonly string[];
  folders: readonly string[];
  notes: readonly ManualStateNote[];
  preservedRecordIds: readonly string[];
  settings: {
    ankiDeck: string;
    rootFolder: string;
  };
  vault: string;
  version: number;
}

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

function storedLedger(stored: StoredSettings): Record<string, unknown> {
  const ledger = stored["noteLifecycle"];
  if (ledger === undefined) {
    return {};
  }
  if (!isRecord(ledger)) {
    throw new Error("data.json noteLifecycle must be an object");
  }
  return { ...ledger };
}

function isManualRecord(
  key: string,
  value: unknown,
  manualDecks: ReadonlySet<string>,
  manualNoteIds: ReadonlySet<number>,
): boolean {
  if (manualNoteIds.has(Number(key))) {
    return true;
  }
  return isRecord(value) && typeof value["lastDeck"] === "string"
    ? manualDecks.has(value["lastDeck"])
    : false;
}

export function mergeManualSettings(
  params: MergeSettingsParams,
): MergeSettingsResult {
  const ledger = storedLedger(params.stored);
  for (const [key, value] of Object.entries(ledger)) {
    if (isManualRecord(key, value, params.manualDecks, params.manualNoteIds)) {
      delete ledger[key];
    }
  }
  const preservedRecordIds = Object.keys(ledger);
  for (const [id, record] of Object.entries(params.records)) {
    ledger[String(id)] = record;
  }
  return {
    next: {
      ...params.stored,
      ankiDeck: params.ankiDeck,
      noteLifecycle: ledger,
      rootFolder: params.rootFolder,
    },
    preservedRecordIds,
  };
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
  return path.join(vaultDir, ".obsidian", "plugins", "notepalace", "data.json");
}

export function stateFile(vaultDir: string): string {
  return path.join(
    vaultDir,
    ".obsidian",
    "plugins",
    "notepalace",
    "manual-state.json",
  );
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.every((entry) => typeof entry === "string")
    ? (value as string[])
    : null;
}

function isRecordEntry(value: unknown): value is NoteLifecycleRecord {
  return (
    isRecord(value) &&
    typeof value["lastDeck"] === "string" &&
    typeof value["lastHash"] === "string" &&
    typeof value["lastMediaHash"] === "string" &&
    typeof value["lastMod"] === "number" &&
    typeof value["status"] === "string" &&
    typeof value["updatedAt"] === "number" &&
    typeof value["v"] === "number"
  );
}

function parseStateNote(entry: unknown): ManualStateNote | null {
  if (
    !isRecord(entry) ||
    typeof entry["hasAnki"] !== "boolean" ||
    typeof entry["hasVault"] !== "boolean" ||
    typeof entry["id"] !== "number" ||
    typeof entry["key"] !== "string" ||
    (entry["path"] !== null && typeof entry["path"] !== "string")
  ) {
    return null;
  }
  const media = stringArray(entry["media"]);
  if (media === null) {
    return null;
  }
  if (entry["ankiMod"] !== undefined && typeof entry["ankiMod"] !== "number") {
    return null;
  }
  if (entry["record"] !== undefined && !isRecordEntry(entry["record"])) {
    return null;
  }
  return {
    ...(entry["ankiMod"] === undefined ? {} : { ankiMod: entry["ankiMod"] }),
    hasAnki: entry["hasAnki"],
    hasVault: entry["hasVault"],
    id: entry["id"],
    key: entry["key"],
    media,
    path: entry["path"],
    ...(entry["record"] === undefined ? {} : { record: entry["record"] }),
  };
}

export async function readState(vaultDir: string): Promise<ManualState | null> {
  try {
    const parsed = JSON.parse(
      await readFile(stateFile(vaultDir), "utf8"),
    ) as unknown;
    if (!isRecord(parsed) || parsed["version"] !== manualStateVersion) {
      return null;
    }
    const decks = stringArray(parsed["decks"]);
    const folders = stringArray(parsed["folders"]);
    const preservedRecordIds = stringArray(parsed["preservedRecordIds"]);
    if (
      decks === null ||
      folders === null ||
      preservedRecordIds === null ||
      typeof parsed["vault"] !== "string" ||
      !isRecord(parsed["settings"]) ||
      typeof parsed["settings"]["ankiDeck"] !== "string" ||
      typeof parsed["settings"]["rootFolder"] !== "string" ||
      !Array.isArray(parsed["notes"])
    ) {
      return null;
    }
    const notes: ManualStateNote[] = [];
    for (const entry of parsed["notes"]) {
      const note = parseStateNote(entry);
      if (note === null) {
        return null;
      }
      notes.push(note);
    }
    return {
      decks,
      folders,
      notes,
      preservedRecordIds,
      settings: {
        ankiDeck: parsed["settings"]["ankiDeck"],
        rootFolder: parsed["settings"]["rootFolder"],
      },
      vault: parsed["vault"],
      version: manualStateVersion,
    };
  } catch {
    return null;
  }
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

export async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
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

export async function removeFolder(folder: string): Promise<void> {
  await rm(folder, { force: true, recursive: true });
}

export async function removeFile(file: string): Promise<void> {
  await rm(file, { force: true });
}

export async function isFolder(target: string): Promise<boolean> {
  try {
    return (await stat(target)).isDirectory();
  } catch {
    return false;
  }
}

async function removeNoteFormsIn(folder: string): Promise<void> {
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return;
    }
    throw error;
  }
  for (const entry of entries) {
    const target = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "attachments") {
        await rm(target, { force: true, recursive: true });
        continue;
      }
      await removeNoteFormsIn(target);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".md")) {
      continue;
    }
    const content = await readFile(target, "utf8");
    if (/```note-form[^\n]*\n[\s\S]*?\n```/.test(content)) {
      await unlink(target);
    }
  }
}

export async function removeGeneratedNotes(folder: string): Promise<void> {
  await removeNoteFormsIn(folder);
}

export async function copyBinary(
  source: string,
  target: string,
): Promise<void> {
  await ensureFolder(path.dirname(target));
  await copyFile(source, target);
}
