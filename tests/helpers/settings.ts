import { ISettings } from "src/conf/settings";

export function createSettings(overrides: Partial<ISettings> = {}): ISettings {
  return {
    ankiConnectPermission: false,
    rootFolder: "",
    isImportNewNotesEnabled: true,
    fieldMappings: {},
    noteLifecycle: {},
    ...overrides,
  };
}
