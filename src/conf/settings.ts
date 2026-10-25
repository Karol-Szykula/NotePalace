import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";

export interface ISettings {
  ankiConnectPermission: boolean;
  fieldMappings: Record<string, Record<string, string>>;
  ignoredDirectories: string;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
}
