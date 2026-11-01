import { spawn, type ChildProcess } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  chromium,
  test as base,
  type Browser,
  type CDPSession,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { startAnki, type Anki } from "./anki";
import { prepareVault, removeVault, type E2eVault } from "./vault";

const cdpPollMs = 250;
const cdpTimeoutMs = 60_000;
const debuggingPortFile = "DevToolsActivePort";
const stopTimeoutMs = 5_000;
const trustTimeoutMs = 15_000;
const viewportWidth = 640;
const viewportHeight = 700;
const statusBarHeight = 40;
const screenshotHeight = viewportHeight - statusBarHeight;
const defaultBinary = "/usr/bin/obsidian";

const launchFlags = [
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--force-device-scale-factor=1",
  "--force-color-profile=srgb",
  "--disable-lcd-text",
  "--disable-font-subpixel-positioning",
  "--disable-partial-raster",
  "--disable-gpu-compositing",
  "--disable-threaded-animation",
  "--disable-threaded-scrolling",
  "--disable-checker-imaging",
  "--disable-image-animation-resync",
  "--disable-new-content-rendering-timeout",
  "--run-all-compositor-stages-before-draw",
];

export interface Obsidian {
  readonly page: Page;
  step<T>(name: string, run: () => Promise<T>): Promise<T>;
}

export const test = base.extend<{ anki: Anki; obsidian: Obsidian }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  anki: async ({}, use) => {
    const anki = await startAnki();
    try {
      await use(anki);
    } finally {
      await anki.stop();
    }
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  obsidian: async ({}, use, testInfo) => {
    const vault = await prepareVault(process.cwd());
    let running: RunningObsidian | null = null;
    try {
      running = await startObsidian(vault);
      const started = running;
      let stepIndex = 0;
      await use({
        page: started.page,
        step: (name, run) => {
          stepIndex += 1;
          return captureStep({
            index: stepIndex,
            name,
            run,
            session: started.session,
            testInfo,
          });
        },
      });
    } finally {
      await stopObsidian(running);
      await removeVault(vault);
    }
  },
});

interface RunningObsidian {
  readonly browser: Browser;
  readonly child: ChildProcess;
  readonly page: Page;
  readonly session: CDPSession;
}

async function startObsidian(vault: E2eVault): Promise<RunningObsidian> {
  const child = spawn(
    process.env["OBSIDIAN_BIN"] ?? defaultBinary,
    [
      `--user-data-dir=${vault.userData}`,
      ...launchFlags,
      "--remote-debugging-port=0",
      vault.path,
    ],
    {
      stdio: "ignore",
    },
  );
  const startupFailed = new Promise<never>((_, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      reject(
        new Error(
          `Obsidian stopped before its debugging port opened (code: ${String(code)}, signal: ${String(signal)})`,
        ),
      );
    });
  });
  startupFailed.catch(() => undefined);
  let browser: Browser | null = null;
  try {
    const endpoint = await Promise.race([
      waitForEndpoint(vault.userData),
      startupFailed,
    ]);
    browser = await chromium.connectOverCDP(endpoint);
    const page = await firstPage(browser);
    await page.waitForSelector(".workspace", { timeout: cdpTimeoutMs });
    await trustVault(page);
    const session = await screenshotSession(browser, page);
    await page.evaluate(() => document.fonts.ready);
    return { browser, child, page, session };
  } catch (error) {
    await browser?.close().catch(() => undefined);
    await stop(child);
    throw error;
  }
}

async function stopObsidian(running: RunningObsidian | null): Promise<void> {
  if (running === null) {
    return;
  }
  await running.browser.close().catch(() => undefined);
  await stop(running.child);
}

interface StepInput<T> {
  readonly index: number;
  readonly name: string;
  readonly run: () => Promise<T>;
  readonly session: CDPSession;
  readonly testInfo: TestInfo;
}

async function captureStep<T>(input: StepInput<T>): Promise<T> {
  const label = `${String(input.index).padStart(2, "0")} ${input.name}`;
  return base.step(input.name, async () => {
    await attachScreenshot(input.session, input.testInfo, `${label} (before)`);
    try {
      return await input.run();
    } finally {
      await attachScreenshot(input.session, input.testInfo, `${label} (after)`);
    }
  });
}

async function attachScreenshot(
  session: CDPSession,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  const shot = await session
    .send("Page.captureScreenshot", {
      captureBeyondViewport: false,
      clip: {
        height: screenshotHeight,
        scale: 1,
        width: viewportWidth,
        x: 0,
        y: 0,
      },
      format: "png",
    })
    .then(
      (value) => ({ data: value.data }),
      (error: unknown) => ({ error }),
    );
  if ("error" in shot) {
    await testInfo
      .attach(`${name} (capture failed)`, {
        body: String(shot.error),
        contentType: "text/plain",
      })
      .catch(() => undefined);
    return;
  }
  const body = Buffer.from(shot.data, "base64");
  await testInfo
    .attach(name, {
      body,
      contentType: "image/png",
    })
    .catch(() => undefined);
  await writeStepPng(testInfo, name, body);
}

async function writeStepPng(
  testInfo: TestInfo,
  name: string,
  body: Buffer,
): Promise<void> {
  try {
    await writeFile(testInfo.outputPath(`${slugOf(name)}.png`), body);
  } catch (error) {
    await testInfo
      .attach(`${name} (file not written)`, {
        body: String(error),
        contentType: "text/plain",
      })
      .catch(() => undefined);
  }
}

function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function screenshotSession(
  browser: Browser,
  page: Page,
): Promise<CDPSession> {
  const context = browser.contexts()[0];
  if (context === undefined) {
    throw new Error("Obsidian opened no browser context");
  }
  const session = await context.newCDPSession(page);
  await session.send("Emulation.setDeviceMetricsOverride", {
    deviceScaleFactor: 1,
    height: viewportHeight,
    mobile: false,
    width: viewportWidth,
  });
  return session;
}

async function trustVault(page: Page): Promise<void> {
  const trust = page.getByRole("button", {
    name: "Trust author and enable plugins",
  });
  const didPrompt = await trust.waitFor({ timeout: trustTimeoutMs }).then(
    () => true,
    () => false,
  );
  if (!didPrompt) {
    return;
  }
  await trust.click();
  await trust.waitFor({ state: "detached" });
}

async function firstPage(browser: Browser): Promise<Page> {
  const deadline = Date.now() + cdpTimeoutMs;
  while (Date.now() < deadline) {
    const page = browser.contexts()[0]?.pages()[0];
    if (page !== undefined) {
      return page;
    }
    await sleep(cdpPollMs);
  }
  throw new Error("Obsidian exposed no window");
}

async function waitForEndpoint(userData: string): Promise<string> {
  const deadline = Date.now() + cdpTimeoutMs;
  while (Date.now() < deadline) {
    const port = await debuggingPort(userData);
    if (port !== null && (await isListening(port))) {
      return `http://127.0.0.1:${String(port)}`;
    }
    await sleep(cdpPollMs);
  }
  throw new Error(`Obsidian did not open a debugging port in ${userData}`);
}

async function debuggingPort(userData: string): Promise<number | null> {
  const contents = await readFile(
    path.join(userData, debuggingPortFile),
    "utf8",
  ).catch(() => null);
  if (contents === null) {
    return null;
  }
  const [firstLine = ""] = contents.split("\n");
  const port = Number(firstLine.trim());
  return Number.isInteger(port) && port > 0 ? port : null;
}

function isListening(port: number): Promise<boolean> {
  return fetch(`http://127.0.0.1:${String(port)}/json/version`).then(
    (response) => response.ok,
    () => false,
  );
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  child.kill("SIGTERM");
  if (!(await waitForExit(child, stopTimeoutMs))) {
    child.kill("SIGKILL");
  }
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}
