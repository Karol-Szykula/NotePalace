import { defaultAnkiConnectUrl } from "src/conf/constants";
import type { ISettings } from "src/conf/settings";

export const defaultSettings = (): ISettings => ({
  ankiConnectPermission: false,
  ankiConnectUrl: defaultAnkiConnectUrl,
  fieldMappings: {},
  isImportNewNotesEnabled: true,
  noteLifecycle: {},
  rootFolder: "",
});
