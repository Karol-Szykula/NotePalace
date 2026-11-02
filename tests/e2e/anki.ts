import { spawn, type ChildProcess } from "node:child_process";
import {
  access,
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from "node:fs/promises";
import net from "node:net";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const ankiConnectAddonId = "2055492159";
const ankiConnectConfig = {
  apiKey: null,
  apiLogPath: null,
  ignoreOriginList: [],
  webBindAddress: "127.0.0.1",
  webBindPort: 8765,
  webCorsOriginList: ["http://localhost"],
};
const ankiConnectPort = 8765;
const ankiConnectUrl = `http://127.0.0.1:${String(ankiConnectPort)}`;
const ankiProfileTemplate =
  process.env["ANKI_PROFILE_TEMPLATE"] ??
  path.join(process.cwd(), "docker/e2e/anki/prefs21.db");
const apiTimeoutMs = 5_000;
const apiVersion = 6;
const bundledAnkiBinary = "/opt/anki/anki";
const bundledAnkiConnectDir = "/opt/anki-connect";
const hostAnkiConnectDir = path.join(
  homedir(),
  ".local",
  "share",
  "Anki2",
  "addons21",
  ankiConnectAddonId,
);
const pollMs = 250;
const portCheckTimeoutMs = 1_000;
const requirements = "Obsidian 1.14.4, Anki 26.09.3 and AnkiConnect 23.10.29.0";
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
  await assertPortFree();
  const [binary, connectDir] = await Promise.all([
    resolveAnkiBinary(),
    resolveAnkiConnectDir(),
  ]);
  const base = await prepareProfile(connectDir);
  const { child, exited } = spawnAnki(binary, base);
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

async function resolveAnkiBinary(): Promise<string> {
  const configured = process.env["ANKI_BIN"];
  if (configured !== undefined && configured !== "") {
    return configured;
  }
  return (await exists(bundledAnkiBinary)) ? bundledAnkiBinary : "anki";
}

async function resolveAnkiConnectDir(): Promise<string> {
  const configured = process.env["ANKI_CONNECT_DIR"];
  if (configured !== undefined && configured !== "") {
    if (await exists(configured)) {
      return configured;
    }
    throw new Error(
      `ANKI_CONNECT_DIR points at ${configured}, which does not exist; the Anki suite needs ${requirements}`,
    );
  }
  for (const candidate of [bundledAnkiConnectDir, hostAnkiConnectDir]) {
    if (await exists(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `no AnkiConnect add-on found; the Anki suite needs ${requirements}`,
  );
}

async function assertPortFree(): Promise<void> {
  const isBusy = await new Promise<boolean>((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: ankiConnectPort });
    const finish = (busy: boolean) => {
      socket.destroy();
      resolve(busy);
    };
    socket.setTimeout(portCheckTimeoutMs, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
  if (isBusy) {
    throw new Error(
      `another Anki already answers on ${ankiConnectUrl}; close it before running the suite`,
    );
  }
}

async function prepareProfile(connectDir: string): Promise<string> {
  const base = await mkdtemp(path.join(tmpdir(), "notepalace-anki-"));
  try {
    const addonPath = path.join(base, "addons21", ankiConnectAddonId);
    await mkdir(addonPath, { recursive: true });
    await copyFile(ankiProfileTemplate, path.join(base, "prefs21.db")).catch(
      () => {
        throw new Error(
          `the Anki profile template is missing at ${ankiProfileTemplate}`,
        );
      },
    );
    await cp(connectDir, addonPath, {
      filter: (source) => path.basename(source) !== "config.json",
      recursive: true,
    });
    await writeFile(
      path.join(addonPath, "config.json"),
      `${JSON.stringify(ankiConnectConfig, null, 2)}\n`,
    );
    return base;
  } catch (error) {
    await rm(base, { force: true, recursive: true });
    throw error;
  }
}

function spawnAnki(binary: string, base: string): SpawnedAnki {
  const child = spawn(binary, ["-b", base], {
    env: {
      ...process.env,
      LANG: "C.UTF-8",
      QTWEBENGINE_CHROMIUM_FLAGS: "--no-sandbox",
    },
    stdio: "ignore",
  });
  const exited = new Promise<never>((_, reject) => {
    child.once("error", (error) => {
      reject(
        new Error(
          `could not start ${binary}: ${error.message}; the Anki suite needs ${requirements}`,
        ),
      );
    });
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

function exists(target: string): Promise<boolean> {
  return access(target).then(
    () => true,
    () => false,
  );
}
