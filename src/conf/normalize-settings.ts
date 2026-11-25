import { defaultAnkiConnectUrl } from "src/conf/constants";
import type { ISettings } from "src/conf/settings";
import { defaultSettings } from "src/conf/defaults";
import { isRecord } from "src/conf/guards";
import {
  noteLifecycleRecordVersion,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle-records";

function normalizedRecord<T>(value: unknown): Record<string, T> {
  return isRecord(value) ? (value as Record<string, T>) : {};
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function storedAnkiConnectUrl(stored: unknown): string {
  if (typeof stored !== "string") {
    return defaultAnkiConnectUrl;
  }
  const trimmed = stored.trim();
  return isHttpUrl(trimmed) ? trimmed : defaultAnkiConnectUrl;
}

export function normalizeDeckName(stored: unknown): string {
  if (typeof stored !== "string") {
    return "";
  }
  return stored
    .split("::")
    .map((segment) => segment.trim())
    .filter((segment) => segment !== "")
    .join("::");
}

function isCurrentRecord(record: unknown): record is NoteLifecycleRecord {
  return (
    isRecord(record) &&
    record["v"] === noteLifecycleRecordVersion &&
    typeof record["lastDeck"] === "string" &&
    typeof record["lastHash"] === "string" &&
    typeof record["lastMediaHash"] === "string" &&
    typeof record["lastMod"] === "number"
  );
}

function currentRecords(value: unknown): Record<number, NoteLifecycleRecord> {
  const stored = normalizedRecord<NoteLifecycleRecord>(value);
  const records: Record<number, NoteLifecycleRecord> = {};
  for (const [noteId, record] of Object.entries(stored)) {
    if (!isCurrentRecord(record)) {
      continue;
    }
    records[Number(noteId)] = record;
  }
  return records;
}

export function normalizeSettings(stored: unknown): ISettings {
  if (!isRecord(stored)) {
    return { ...defaultSettings() };
  }
  return {
    ankiConnectPermission:
      typeof stored["ankiConnectPermission"] === "boolean"
        ? stored["ankiConnectPermission"]
        : defaultSettings().ankiConnectPermission,
    ankiConnectUrl: storedAnkiConnectUrl(stored["ankiConnectUrl"]),
    ankiDeck: normalizeDeckName(stored["ankiDeck"]),
    fieldMappings: normalizedRecord<Record<string, string>>(
      stored["fieldMappings"],
    ),
    isImportNewNotesEnabled:
      typeof stored["isImportNewNotesEnabled"] === "boolean"
        ? stored["isImportNewNotesEnabled"]
        : defaultSettings().isImportNewNotesEnabled,
    noteLifecycle: currentRecords(stored["noteLifecycle"]),
    rootFolder:
      typeof stored["rootFolder"] === "string"
        ? stored["rootFolder"].trim()
        : defaultSettings().rootFolder,
  };
}
