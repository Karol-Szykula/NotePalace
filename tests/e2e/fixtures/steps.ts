import { writeFile } from "node:fs/promises";
import {
  test as base,
  type Browser,
  type CDPSession,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { screenshotSession, screenshotClip } from "./obsidian";
import { findPageWith, syncDialogSelector } from "./windows";

interface StepInput<T> {
  readonly index: number;
  readonly name: string;
  readonly run: () => Promise<T>;
  readonly page: () => Promise<Page>;
  readonly sessionFor: (page: Page) => Promise<CDPSession>;
  readonly testInfo: TestInfo;
}

interface StepRecorderInput {
  readonly browser: Browser;
  readonly mainPage: Page;
  readonly mainSession: CDPSession;
  readonly testInfo: TestInfo;
}

export function createStepRecorder(input: StepRecorderInput) {
  let index = 0;
  const sessions = new Map<Page, Promise<CDPSession>>();

  const sessionFor = (page: Page): Promise<CDPSession> => {
    if (page === input.mainPage) {
      return Promise.resolve(input.mainSession);
    }
    const known = sessions.get(page);
    if (known !== undefined) {
      return known;
    }
    const created = screenshotSession(input.browser, page);
    sessions.set(page, created);
    return created;
  };

  const capturePage = async (): Promise<Page> => {
    const dialog = await findPageWith(input.mainPage, syncDialogSelector);
    return dialog ?? input.mainPage;
  };

  return async function step<T>(
    name: string,
    run: () => Promise<T>,
  ): Promise<T> {
    index += 1;
    return captureStep({
      index,
      name,
      run,
      page: capturePage,
      sessionFor,
      testInfo: input.testInfo,
    });
  };
}

async function captureStep<T>(input: StepInput<T>): Promise<T> {
  const label = `${String(input.index).padStart(2, "0")} ${input.name}`;
  return base.step(input.name, async () => {
    await attachScreenshot(input, `${label} (before)`);
    try {
      return await input.run();
    } finally {
      await attachScreenshot(input, `${label} (after)`);
    }
  });
}

async function attachScreenshot<T>(
  input: StepInput<T>,
  name: string,
): Promise<void> {
  const session = await input.sessionFor(await input.page());
  const shot = await session
    .send("Page.captureScreenshot", {
      captureBeyondViewport: false,
      clip: screenshotClip,
      format: "png",
    })
    .then(
      (value) => ({ data: value.data }),
      (error: unknown) => ({ error }),
    );
  if ("error" in shot) {
    await input.testInfo
      .attach(`${name} (capture failed)`, {
        body: String(shot.error),
        contentType: "text/plain",
      })
      .catch(() => undefined);
    return;
  }
  const body = Buffer.from(shot.data, "base64");
  await input.testInfo
    .attach(name, {
      body,
      contentType: "image/png",
    })
    .catch(() => undefined);
  await writeStepPng(input.testInfo, name, body);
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
