import type { ISettings } from "src/conf/settings";
import { defaultSettings } from "src/conf/defaults";
import { isRecord } from "src/conf/guards";

function normalizedRecord<T>(value: unknown): Record<string, T> {
  return isRecord(value) ? (value as Record<string, T>) : {};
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
    ignoredDirectories:
      typeof stored["ignoredDirectories"] === "string"
        ? stored["ignoredDirectories"]
        : defaultSettings().ignoredDirectories,
    isImportNewNotesEnabled:
      typeof stored["isImportNewNotesEnabled"] === "boolean"
        ? stored["isImportNewNotesEnabled"]
        : defaultSettings().isImportNewNotesEnabled,
    noteLifecycle: normalizedRecord(stored["noteLifecycle"]),
  };
}
