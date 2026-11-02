import { spawn, type ChildProcess } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const ankiConnectAddonId = "2055492159";
const ankiConnectUrl = "http://127.0.0.1:8765";
const ankiBinary = process.env["ANKI_BIN"] ?? "/opt/anki/anki";
const ankiConnectDir = process.env["ANKI_CONNECT_DIR"] ?? "/opt/anki-connect";
const ankiProfileTemplate =
  process.env["ANKI_PROFILE_TEMPLATE"] ??
  path.join(process.cwd(), "docker/e2e/anki/prefs21.db");
const apiTimeoutMs = 5_000;
const apiVersion = 6;
const pollMs = 250;
const startTimeoutMs = 60_000;
const stopTimeoutMs = 5_000;

export interface Anki {
  readonly deckNames: () => Promise<string[]>;
  readonly stop: () => Promise<void>;
  readonly version: () => Promise<number>;
}

interface SpawnedAnki {
  readonly child: ChildProcess;
  readonly exited: Promise<never>;
}

export async function startAnki(): Promise<Anki> {
  const base = await prepareProfile();
  const { child, exited } = spawnAnki(base);
  try {
    await Promise.race([waitForApi(), exited]);
  } catch (error) {
    await stopAnki(child, base);
    throw error;
  }
  return {
    deckNames: () => invoke<string[]>("deckNames"),
    stop: () => stopAnki(child, base),
    version: () => invoke<number>("version"),
  };
}

async function prepareProfile(): Promise<string> {
  const base = await mkdtemp(path.join(tmpdir(), "notepalace-anki-"));
  const addonPath = path.join(base, "addons21", ankiConnectAddonId);
  await mkdir(addonPath, { recursive: true });
  await copyFile(ankiProfileTemplate, path.join(base, "prefs21.db")).catch(
    () => {
      throw new Error(
        `the Anki profile template is missing at ${ankiProfileTemplate}`,
      );
    },
  );
  await cp(ankiConnectDir, addonPath, { recursive: true });
  return base;
}

function spawnAnki(base: string): SpawnedAnki {
  const child = spawn(ankiBinary, ["-b", base], {
    env: {
      ...process.env,
      LANG: "C.UTF-8",
      QTWEBENGINE_CHROMIUM_FLAGS: "--no-sandbox",
    },
    stdio: "ignore",
  });
  const exited = new Promise<never>((_, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      reject(
        new Error(
          `Anki stopped before its API answered (code: ${String(code)}, signal: ${String(signal)})`,
        ),
      );
    });
  });
  exited.catch(() => undefined);
  return { child, exited };
}

async function waitForApi(): Promise<void> {
  const deadline = Date.now() + startTimeoutMs;
  while (Date.now() < deadline) {
    const isUp = await invoke<number>("version").then(
      () => true,
      () => false,
    );
    if (isUp) {
      return;
    }
    await sleep(pollMs);
  }
  throw new Error(`AnkiConnect did not answer on ${ankiConnectUrl}`);
}

async function invoke<T>(
  action: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(ankiConnectUrl, {
    body: JSON.stringify({ action, params, version: apiVersion }),
    method: "POST",
    signal: AbortSignal.timeout(apiTimeoutMs),
  });
  const payload = (await response.json()) as {
    readonly error: string | null;
    readonly result: T;
  };
  if (payload.error !== null) {
    throw new Error(payload.error);
  }
  return payload.result;
}

async function stopAnki(child: ChildProcess, base: string): Promise<void> {
  await invoke("guiExitAnki").catch(() => undefined);
  if (!(await waitForExit(child, stopTimeoutMs))) {
    child.kill("SIGTERM");
  }
  if (!(await waitForExit(child, stopTimeoutMs))) {
    child.kill("SIGKILL");
  }
  await rm(base, { force: true, recursive: true });
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}
