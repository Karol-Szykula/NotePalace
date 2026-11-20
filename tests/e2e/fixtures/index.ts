import { test as base, type TestInfo } from "@playwright/test";
import { AnkiConnect } from "../model/anki/AnkiConnect.po";
import { ObsidianApp } from "../model/obsidian/ObsidianApp.po";
import { startAnki } from "./anki";
import { startObsidian, stopObsidian, type RunningObsidian } from "./obsidian";
import { createStepRecorder } from "./steps";
import {
  prepareVault,
  removeVault,
  type E2eVault,
  type VaultSeed,
} from "./vault";

export interface ObsidianSession {
  readonly app: ObsidianApp;
  readonly step: <T>(name: string, run: () => Promise<T>) => Promise<T>;
  readonly vault: E2eVault;
}

export type VaultSeeder = (anki: AnkiConnect) => Promise<VaultSeed>;

const emptyVaultSeed: VaultSeeder = async () => ({});

export const test = base.extend<{
  anki: AnkiConnect;
  obsidian: ObsidianSession;
  vaultSeed: VaultSeeder;
}>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  anki: async ({}, use, testInfo) => {
    const running = await startAnki(testInfo.workerIndex);
    try {
      await use(new AnkiConnect(running.url));
    } finally {
      await running.stop();
    }
  },
  obsidian: async ({ anki, trace, vaultSeed }, use, testInfo) => {
    const seed = await vaultSeed(anki);
    const vault = await prepareVault(process.cwd(), anki.url, seed);
    const isTraceRecording = isTraceOn(trace);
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
      if (isTraceRecording && running !== null) {
        await attachTrace(running, testInfo);
      }
      await stopObsidian(running);
      await removeVault(vault);
    }
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(emptyVaultSeed);
  },
});

async function attachTrace(
  running: RunningObsidian,
  testInfo: TestInfo,
): Promise<void> {
  const context = running.browser.contexts()[0];
  if (context === undefined) {
    return;
  }
  const tracePath = testInfo.outputPath("context-trace.zip");
  await context.tracing.stop({ path: tracePath });
  await testInfo.attach("trace", {
    contentType: "application/zip",
    path: tracePath,
  });
}

function isTraceOn(value: unknown): boolean {
  if (value === "on") {
    return true;
  }
  return (
    typeof value === "object" &&
    value !== null &&
    "mode" in value &&
    value.mode === "on"
  );
}

export { expect } from "@playwright/test";
