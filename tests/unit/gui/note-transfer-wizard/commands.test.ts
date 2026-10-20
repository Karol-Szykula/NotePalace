/**
 * @jest-environment jsdom
 *
 * The transfer command surface keeps global deck actions separate from the
 * current-note actions, which are available only while editing Markdown.
 */
import "obsidian-test-mocks/jest-setup";
import type { App, Command } from "obsidian";
import { App as ObsidianApp } from "obsidian-test-mocks/obsidian";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import { registerTransferCommands } from "src/gui/note-transfer-wizard/commands";
import { createSettings } from "../../../helpers/settings";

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

test("given a plugin host when transfer commands register then exposes global and current-note ids", () => {
  // given
  const { host, commands } = fakeHost();
  const expectedCommands = [
    ["import-deck-from-anki", t("commandNames.importDeck")],
    ["export-deck-to-anki", t("commandNames.exportDeck")],
    ["sync-with-anki", t("commandNames.sync")],
    ["import-note-from-anki", t("commandNames.importNote")],
    ["export-note-to-anki", t("commandNames.exportNote")],
    ["sync-note-with-anki", t("commandNames.syncNote")],
  ];

  // when
  registerTransferCommands(host);

  // then
  expect(commands.map((command) => [command.id, command.name])).toEqual(
    expectedCommands,
  );
});

test("given no active Markdown file when a current-note command checks availability then it is hidden", () => {
  // given
  const { host, commands } = fakeHost();
  registerTransferCommands(host);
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
