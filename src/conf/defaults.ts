import type { ISettings } from "src/conf/settings";

export const defaultSettings = (): ISettings => ({
  ankiConnectPermission: false,
  fieldMappings: {},
  ignoredDirectories: "",
  isImportNewNotesEnabled: true,
  noteLifecycle: {},
});
