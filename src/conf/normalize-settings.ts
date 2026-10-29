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
        ? stored["rootFolder"]
        : defaultSettings().rootFolder,
  };
}
