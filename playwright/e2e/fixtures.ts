import { spawn, type ChildProcess } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import net from "node:net";
import {
  chromium,
  test as base,
  type Browser,
  type CDPSession,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { prepareVault, removeVault } from "./vault";

const cdpPollMs = 250;
const cdpTimeoutMs = 60_000;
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

export const test = base.extend<{ obsidian: Obsidian }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  obsidian: async ({}, use, testInfo) => {
    const vault = await prepareVault(process.cwd());
    const port = await freePort();
    const binary = process.env["OBSIDIAN_BIN"] ?? defaultBinary;
    const child = spawn(
      binary,
      [
        `--user-data-dir=${vault.userData}`,
        ...launchFlags,
        `--remote-debugging-port=${port}`,
        vault.path,
      ],
      {
        stdio: "ignore",
      },
    );
    let browser: Browser | null = null;
    let stepIndex = 0;
    try {
      const endpoint = await waitForCdp(port);
      browser = await chromium.connectOverCDP(endpoint);
      const page = await firstPage(browser);
      await page.waitForSelector(".workspace", { timeout: cdpTimeoutMs });
      await trustVault(page);
      const session = await screenshotSession(browser, page);
      await page.evaluate(() => document.fonts.ready);
      await use({
        page,
        step: (name, run) => {
          stepIndex += 1;
          return captureStep({
            index: stepIndex,
            name,
            run,
            session,
            testInfo,
          });
        },
      });
    } finally {
      await browser?.close().catch(() => undefined);
      await stop(child);
      await removeVault(vault);
    }
  },
});

interface StepInput<T> {
  readonly index: number;
  readonly name: string;
  readonly run: () => Promise<T>;
  readonly session: CDPSession;
  readonly testInfo: TestInfo;
}

async function captureStep<T>(input: StepInput<T>): Promise<T> {
  const attachmentName = `${String(input.index).padStart(2, "0")} ${input.name}`;
  return base.step(input.name, async () => {
    try {
      return await input.run();
    } finally {
      const shot = await input.session.send("Page.captureScreenshot", {
        captureBeyondViewport: false,
        clip: {
          height: screenshotHeight,
          scale: 1,
          width: viewportWidth,
          x: 0,
          y: 0,
        },
        format: "png",
      });
      await input.testInfo.attach(attachmentName, {
        body: Buffer.from(shot.data, "base64"),
        contentType: "image/png",
      });
    }
  });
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

async function waitForCdp(port: number): Promise<string> {
  const endpoint = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + cdpTimeoutMs;
  while (Date.now() < deadline) {
    if (await isListening(endpoint)) {
      return endpoint;
    }
    await sleep(cdpPollMs);
  }
  throw new Error(`Obsidian did not open a debugging port on ${endpoint}`);
}

function isListening(endpoint: string): Promise<boolean> {
  return fetch(`${endpoint}/json/version`).then(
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

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}
