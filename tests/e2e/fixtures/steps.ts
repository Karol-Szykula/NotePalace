import { writeFile } from "node:fs/promises";
import { test as base, type CDPSession, type TestInfo } from "@playwright/test";
import { screenshotClip } from "./obsidian";

interface StepInput<T> {
  readonly index: number;
  readonly name: string;
  readonly run: () => Promise<T>;
  readonly session: CDPSession;
  readonly testInfo: TestInfo;
}

interface StepRecorderInput {
  readonly session: CDPSession;
  readonly testInfo: TestInfo;
}

export function createStepRecorder(input: StepRecorderInput) {
  let index = 0;
  return async function step<T>(
    name: string,
    run: () => Promise<T>,
  ): Promise<T> {
    index += 1;
    return captureStep({
      index,
      name,
      run,
      session: input.session,
      testInfo: input.testInfo,
    });
  };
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
      clip: screenshotClip,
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
