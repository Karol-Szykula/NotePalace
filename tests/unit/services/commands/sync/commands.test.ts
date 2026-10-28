/**
 * @jest-environment jsdom
 *
 * The sync command surface exposes one global action and one current-note
 * action, the latter available only while editing Markdown.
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
      saveData: jest.fn(async (): Promise<void> => undefined),
      settings: createSettings(),
    },
  };
}

test("given a plugin host when sync commands register then exposes the global and current-note ids", () => {
  // given
  const { host, commands } = fakeHost();
  const expectedCommands = [
    ["sync-with-anki", t("commandNames.sync")],
    ["sync-note-with-anki", t("commandNames.syncNote")],
  ];

  // when
  registerSyncCommands(host);

  // then
  expect(commands.map((command) => [command.id, command.name])).toEqual(
    expectedCommands,
  );
});

test("given no active Markdown file when a current-note command checks availability then it is hidden", () => {
  // given
  const { host, commands } = fakeHost();
  registerSyncCommands(host);
  const command = commands.find(
    (candidate) => candidate.id === "sync-note-with-anki",
  );
  if (command?.checkCallback === undefined) {
    throw new Error("sync-note command has no checkCallback");
  }

  // when
  const isAvailable = command.checkCallback(true);

  // then
  expect(isAvailable).toBe(false);
});
