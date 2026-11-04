/**
 * @jest-environment jsdom
 *
 * The sync command surface exposes one global action.
 */
import "obsidian-test-mocks/jest-setup";
import type { App, Command } from "obsidian";
import { App as ObsidianApp } from "obsidian-test-mocks/obsidian";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import { registerSyncCommands } from "src/services/commands/sync/commands";
import { createSettings } from "../../../../helpers/settings";

function fakeHost() {
  const commands: Command[] = [];
  const app = ObsidianApp.createConfigured__({ files: {} });
  return {
    commands,
    host: {
      addCommand: (command: Command): Command => {
        commands.push(command);
        return command;
      },
      anki: new Anki(),
      app: app as unknown as App,
      openSyncDialog: jest.fn(),
      saveData: jest.fn(async (): Promise<void> => undefined),
      settings: createSettings(),
    },
  };
}

test("given a plugin host when sync commands register then exposes the sync command", () => {
  // given
  const { host, commands } = fakeHost();
  const expectedCommands = [["sync-with-anki", t("commandNames.sync")]];

  // when
  registerSyncCommands(host);

  // then
  expect(commands.map((command) => [command.id, command.name])).toEqual(
    expectedCommands,
  );
});
