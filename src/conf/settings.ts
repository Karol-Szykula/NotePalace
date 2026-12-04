import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";

export interface ISettings {
  ankiConnectPermission: boolean;
  ankiConnectUrl: string;
  deckName: string;
  fieldMappings: Record<string, Record<string, string>>;
  isImportNewNotesEnabled: boolean;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
}
