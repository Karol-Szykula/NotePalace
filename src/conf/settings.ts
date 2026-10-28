import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";

export interface ISettings {
  ankiConnectPermission: boolean;
  fieldMappings: Record<string, Record<string, string>>;
  ignoredDirectories: string;
  isImportNewNotesEnabled: boolean;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
}
