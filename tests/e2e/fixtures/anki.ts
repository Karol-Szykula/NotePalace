import { spawn, type ChildProcess } from "node:child_process";
import {
  access,
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import net from "node:net";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { AnkiConnect } from "../model/anki/AnkiConnect.po";

const ankiConnectAddonId = "2055492159";
const ankiProfileTemplate =
  process.env["ANKI_PROFILE_TEMPLATE"] ??
  path.join(process.cwd(), "docker/e2e/anki/prefs21.db");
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
const requirements =
  "Obsidian 1.14.4, Anki 26.09.3 and the AnkiWeb AnkiConnect for it";
const startAttempts = 3;
const ankiPortBase = 20_000;
const ankiPortRange = 100;
const ankiEnvironment = [
  "home",
  "config",
  "data",
  "cache",
  "runtime",
  "tmp",
] as const;
const startTimeoutMs = 60_000;
const stopTimeoutMs = 5_000;

export interface RunningAnki {
  readonly stop: () => Promise<void>;
  readonly url: string;
}

export interface StartAnkiOptions {
  readonly baseDir?: string;
  readonly detached?: boolean;
}

interface SpawnedAnki {
  readonly child: ChildProcess;
  readonly exited: Promise<never>;
}

export async function startAnki(
  workerIndex: number,
  options: StartAnkiOptions = {},
): Promise<RunningAnki> {
  const [binary, connectDir] = await Promise.all([
    resolveAnkiBinary(),
    resolveAnkiConnectDir(),
  ]);
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await startWithFreePort(binary, connectDir, workerIndex, options);
    } catch (error) {
      const isLastAttempt = attempt >= startAttempts;
      if (!(error instanceof AnkiNotReadyError) || isLastAttempt) {
        throw error;
      }
    }
  }
}

class AnkiNotReadyError extends Error {}

async function startWithFreePort(
  binary: string,
  connectDir: string,
  workerIndex: number,
  options: StartAnkiOptions,
): Promise<RunningAnki> {
  const port = await freePortInRange(workerIndex);
  const base = await prepareProfile(connectDir, port, options.baseDir);
  const url = `http://127.0.0.1:${String(port)}`;
  const { child, exited } = spawnAnki(binary, base, options.detached === true);
  try {
    await Promise.race([waitForApi(url), exited]);
  } catch (error) {
    await stopAnki(child, base, url);
    throw error;
  }
  return {
    stop: () => stopAnki(child, base, url),
    url,
  };
}

async function freePortInRange(workerIndex: number): Promise<number> {
  const base = Number(process.env["E2E_ANKI_PORT_BASE"] ?? ankiPortBase);
  if (!Number.isInteger(base) || base <= 0 || base > 65_535) {
    throw new Error(
      `E2E_ANKI_PORT_BASE must be a positive port number, got ${String(base)}`,
    );
  }
  const first = base + workerIndex * ankiPortRange;
  for (let port = first; port < first + ankiPortRange; port += 1) {
    if (port > 65_535) {
      break;
    }
    if (await canListen(port)) {
      return port;
    }
  }
  throw new Error(
    `no free AnkiConnect port for worker ${String(workerIndex)} in ${String(first)}-${String(first + ankiPortRange - 1)}; raise E2E_ANKI_PORT_BASE`,
  );
}

function canListen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => {
      server.close(() => resolve(true));
    });
  });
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

function exists(target: string): Promise<boolean> {
  return access(target).then(
    () => true,
    () => false,
  );
}

async function prepareProfile(
  connectDir: string,
  port: number,
  baseDir?: string,
): Promise<string> {
  const base =
    baseDir ?? (await mkdtemp(path.join(tmpdir(), "notepalace-anki-")));
  try {
    await mkdir(base, { recursive: true });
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
      recursive: true,
    });
    for (const directory of ankiEnvironment) {
      await mkdir(path.join(base, directory), {
        mode: 0o700,
        recursive: true,
      });
    }
    await writeAddonSettings(addonPath, port);
    return base;
  } catch (error) {
    await rm(base, { force: true, recursive: true });
    throw error;
  }
}

async function writeAddonSettings(
  addonPath: string,
  port: number,
): Promise<void> {
  const metaPath = path.join(addonPath, "meta.json");
  const meta = await readJson(metaPath);
  await writeFile(
    metaPath,
    `${JSON.stringify(
      {
        ...meta,
        config: {
          apiKey: null,
          apiLogPath: null,
          ignoreOriginList: [],
          webBindAddress: "127.0.0.1",
          webBindPort: port,
          webCorsOriginList: ["http://localhost", "app://obsidian.md"],
        },
      },
      null,
      2,
    )}\n`,
  );
}

async function readJson(target: string): Promise<Record<string, unknown>> {
  const contents = await readFile(target, "utf8").catch((error: unknown) => {
    if (!isMissingFile(error)) {
      throw error;
    }
    return null;
  });
  if (contents === null) {
    return {};
  }
  try {
    return JSON.parse(contents) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof Error) {
      error.message = `could not parse ${target}: ${error.message}`;
    }
    throw error;
  }
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function spawnAnki(
  binary: string,
  base: string,
  isDetached: boolean,
): SpawnedAnki {
  const child = spawn(binary, ["-b", base], {
    detached: isDetached,
    env: {
      ...process.env,
      HOME: path.join(base, "home"),
      LANG: "C.UTF-8",
      QTWEBENGINE_CHROMIUM_FLAGS: "--no-sandbox",
      TMPDIR: path.join(base, "tmp"),
      XDG_CACHE_HOME: path.join(base, "cache"),
      XDG_CONFIG_HOME: path.join(base, "config"),
      XDG_DATA_HOME: path.join(base, "data"),
      XDG_RUNTIME_DIR: path.join(base, "runtime"),
    },
    stdio: "ignore",
  });
  if (isDetached) {
    child.unref();
  }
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

async function waitForApi(url: string): Promise<void> {
  const client = new AnkiConnect(url);
  const deadline = Date.now() + startTimeoutMs;
  while (Date.now() < deadline) {
    const isUp = await client.version().then(
      () => true,
      () => false,
    );
    if (isUp) {
      return;
    }
    await sleep(pollMs);
  }
  throw new AnkiNotReadyError(`AnkiConnect did not answer on ${url}`);
}

async function stopAnki(
  child: ChildProcess,
  base: string,
  url: string,
): Promise<void> {
  await new AnkiConnect(url).exitApplication().catch(() => undefined);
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
