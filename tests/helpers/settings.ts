import { defaultAnkiConnectUrl } from "src/conf/constants";
import type { ISettings } from "src/conf/settings";

const baseSettings: Omit<ISettings, "fieldMappings" | "noteLifecycle"> = {
  ankiConnectPermission: false,
  ankiConnectUrl: defaultAnkiConnectUrl,
  deckName: "",
  isImportNewNotesEnabled: true,
};

export const createSettings = (
  overrides: Partial<ISettings> = {},
): ISettings => ({
  ...baseSettings,
  fieldMappings: {},
  noteLifecycle: {},
  ...overrides,
});
