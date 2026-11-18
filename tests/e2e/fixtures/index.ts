import { test as base } from "@playwright/test";
import { AnkiConnect } from "../model/anki/AnkiConnect.po";
import { ObsidianApp } from "../model/obsidian/ObsidianApp.po";
import { startAnki } from "./anki";
import { startObsidian, stopObsidian, type RunningObsidian } from "./obsidian";
import { createStepRecorder } from "./steps";
import { prepareVault, removeVault, type E2eVault } from "./vault";

export interface ObsidianSession {
  readonly app: ObsidianApp;
  readonly step: <T>(name: string, run: () => Promise<T>) => Promise<T>;
  readonly vault: E2eVault;
}

export const test = base.extend<{
  anki: AnkiConnect;
  obsidian: ObsidianSession;
}>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  anki: async ({}, use) => {
    const running = await startAnki();
    try {
      await use(new AnkiConnect(running.url));
    } finally {
      await running.stop();
    }
  },
  obsidian: async ({ anki }, use, testInfo) => {
    const vault = await prepareVault(process.cwd(), anki.url);
    let running: RunningObsidian | null = null;
    try {
      running = await startObsidian(vault);
      const started: RunningObsidian = running;
      await use({
        app: new ObsidianApp(started.page),
        vault,
        step: createStepRecorder({
          browser: started.browser,
          mainPage: started.page,
          mainSession: started.session,
          testInfo,
        }),
      });
    } finally {
      await stopObsidian(running);
      await removeVault(vault);
    }
  },
});

export { expect } from "@playwright/test";
