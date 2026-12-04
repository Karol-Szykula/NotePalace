/**
 * @jest-environment jsdom
 *
 * The settings show one sync scope: the deck name the Anki deck and the vault
 * folder share.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { App as ObsidianApp } from "obsidian";
import { SettingsTab } from "src/gui/settings-tab";
import type NotePalace from "../../../main";
import { createSettings } from "../../helpers/settings";

test("given the settings tab when rendered then it names the shared scope once", () => {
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
  expect(tab.containerEl.textContent).toContain("Deck name");
  expect(tab.containerEl.textContent).not.toContain("Vault root folder");
  expect(
    tab.containerEl.querySelector('input[placeholder="Languages"]'),
  ).not.toBeNull();
  expect(tab.containerEl.querySelectorAll("input").length).toBe(1);
});
