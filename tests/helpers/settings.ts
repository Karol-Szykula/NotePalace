import { defaultAnkiConnectUrl } from "src/conf/constants";
import { ISettings } from "src/conf/settings";

export function createSettings(overrides: Partial<ISettings> = {}): ISettings {
  return {
    ankiConnectPermission: false,
    ankiConnectUrl: defaultAnkiConnectUrl,
    ankiDeck: "",
    rootFolder: "",
    isImportNewNotesEnabled: true,
    fieldMappings: {},
    noteLifecycle: {},
    ...overrides,
  };
}
