/**
 * @jest-environment jsdom
 *
 * The settings show the two sync scopes: the vault root folder and the Anki
 * deck.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { App as ObsidianApp } from "obsidian";
import { SettingsTab } from "src/gui/settings-tab";
import type NotePalace from "../../../main";
import { createSettings } from "../../helpers/settings";

test("given the settings tab when rendered then it names both sync scopes", () => {
  // given
  const plugin = {
    saveData: jest.fn(async () => undefined),
    settings: createSettings(),
  } as unknown as NotePalace;
  const tab = new SettingsTab(
    App.createConfigured__({ files: {} }) as unknown as ObsidianApp,
    plugin,
  );

  // when
  tab.display();

  // then
  expect(tab.containerEl.textContent).toContain("Vault root folder");
  expect(tab.containerEl.textContent).toContain("Anki deck");
  expect(
    tab.containerEl.querySelector('input[placeholder="Notes"]'),
  ).not.toBeNull();
  expect(
    tab.containerEl.querySelector('input[placeholder="Languages::French"]'),
  ).not.toBeNull();
});
