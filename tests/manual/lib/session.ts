import { spawn } from "node:child_process";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { describeError } from "src/utils";
import { AnkiConnect } from "../../helpers/anki-connect-client";
import { startAnki } from "../../e2e/fixtures/anki";
import { prepareVault, type E2eVault } from "../../e2e/fixtures/vault";
import {
  ManualUsageError,
  defaultAnkiDeckName,
  loadFixtures,
  selectFixtures,
  type ManualFixtures,
} from "./fixtures";
import { prepareTest, type PrepareReport } from "./seed";
import {
  processIdsForSession,
  processStateFromStat,
  sessionRootFor,
} from "./session-state";

const defaultObsidianBinary = "/usr/bin/obsidian";
const obsidianStartTimeoutMs = 15_000;
const processPollMs = 100;
const stopTimeoutMs = 5_000;

export interface ManualSessionResult {
  readonly ankiUrl: string;
  readonly report: PrepareReport;
  readonly sessionRoot: string;
  readonly vaultPath: string;
}

export async function prepareManualSession(
  repoRoot: string,
  selector: string | undefined,
  isKeep: boolean,
): Promise<ManualSessionResult> {
  if (process.platform !== "linux") {
    throw new ManualUsageError("manual sessions are Linux-only for now");
  }
  const testsManualDir = path.join(repoRoot, "tests", "manual");
  const fixtures = selectFixtures(loadFixtures(testsManualDir), selector);
  const root = sessionRootFor(repoRoot);
  if (!(await cleanupPreviousSession(root))) {
    throw new Error(
      `could not stop the previous manual session; kept at ${root}`,
    );
  }
  await mkdir(root, { recursive: true });
  try {
    return await runSession(repoRoot, root, testsManualDir, fixtures);
  } catch (error) {
    throw await failureFor(error, root, isKeep);
  }
}

async function runSession(
  repoRoot: string,
  root: string,
  testsManualDir: string,
  fixtures: ManualFixtures,
): Promise<ManualSessionResult> {
  const anki = await startAnki(0, {
    baseDir: path.join(root, "anki"),
    detached: true,
  });
  const vault = await prepareSessionVault(repoRoot, root, anki.url);
  const report = await prepareTest(
    {
      ankiConnectUrl: anki.url,
      testsManualDir,
      vaultDir: vault.path,
    },
    fixtures,
  );
  await assertDefaultEmpty(anki.url);
  await openObsidian(vault);
  return {
    ankiUrl: anki.url,
    report,
    sessionRoot: root,
    vaultPath: vault.path,
  };
}

async function prepareSessionVault(
  repoRoot: string,
  root: string,
  ankiUrl: string,
): Promise<E2eVault> {
  return await prepareVault(
    repoRoot,
    ankiUrl,
    {
      activeFile: "README.md",
      isFormNoteIncluded: false,
      settings: { ankiConnectPermission: true },
    },
    { root: path.join(root, "vault-root") },
  );
}

async function assertDefaultEmpty(ankiUrl: string): Promise<void> {
  const anki = new AnkiConnect(ankiUrl);
  const [defaultNotes, deckNames] = await Promise.all([
    anki.findNotes(`deck:"${defaultAnkiDeckName}"`),
    anki.deckNames(),
  ]);
  if (!deckNames.includes(defaultAnkiDeckName)) {
    throw new Error("the temporary Anki profile lost Default");
  }
  if (defaultNotes.length > 0) {
    throw new Error("the temporary Anki profile has notes in Default");
  }
}

async function openObsidian(vault: E2eVault): Promise<void> {
  const child = spawn(
    process.env["OBSIDIAN_BIN"] ?? defaultObsidianBinary,
    [`--user-data-dir=${vault.userData}`, vault.path],
    { detached: true, stdio: "ignore" },
  );
  await new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
  await waitForObsidian(vault.userData);
}

async function waitForObsidian(userData: string): Promise<void> {
  const expected = `--user-data-dir=${userData}`;
  const deadline = Date.now() + obsidianStartTimeoutMs;
  while (Date.now() < deadline) {
    const cmdlines = await readProcessArgs();
    if (
      cmdlines !== null &&
      [...cmdlines.values()].some((args) => isObsidianProcess(args, expected))
    ) {
      return;
    }
    await sleep(processPollMs);
  }
  throw new Error(`Obsidian did not start with ${userData}`);
}

function isObsidianProcess(
  args: readonly string[],
  userDataArgument: string,
): boolean {
  const singleTitle = args.some(
    (arg) =>
      arg.includes(userDataArgument) && arg.includes("/obsidian/app.asar"),
  );
  const separateMain =
    args.includes(userDataArgument) &&
    args.some(
      (arg) =>
        arg.endsWith("/obsidian/app.asar") && !arg.startsWith("--app-path="),
    );
  return singleTitle || separateMain;
}

async function failureFor(
  error: unknown,
  root: string,
  isKeep: boolean,
): Promise<Error> {
  let note = "";
  if (isKeep) {
    note = `\nmanual session kept at ${root}; its processes are still running`;
  } else if (!(await cleanupPreviousSession(root))) {
    note = `\ncould not stop the failed manual session; kept at ${root}`;
  }
  const failure = new Error(`${describeError(error)}${note}`) as Error & {
    cause: unknown;
  };
  failure.cause = error;
  return failure;
}

async function cleanupPreviousSession(root: string): Promise<boolean> {
  const stopped = await stopSessionProcesses(root);
  if (!stopped) {
    return false;
  }
  await rm(root, { force: true, recursive: true });
  return true;
}

async function stopSessionProcesses(root: string): Promise<boolean> {
  const cmdlines = await readProcessArgs();
  if (cmdlines === null) {
    return false;
  }
  let allStopped = true;
  for (const pid of processIdsForSession(cmdlines, root)) {
    if (!(await terminate(pid))) {
      allStopped = false;
    }
  }
  return allStopped;
}

async function readProcessArgs(): Promise<Map<
  number,
  readonly string[]
> | null> {
  const entries = await readProcEntries();
  if (entries === null) {
    return null;
  }
  const cmdlines = new Map<number, readonly string[]>();
  for (const entry of entries) {
    const processArgs = await readProcessArg(entry);
    if (processArgs !== null) {
      cmdlines.set(Number(entry), processArgs);
    }
  }
  return cmdlines;
}

async function readProcEntries(): Promise<string[] | null> {
  try {
    return await readdir("/proc");
  } catch {
    return null;
  }
}

async function readProcessArg(
  entry: string,
): Promise<readonly string[] | null> {
  if (!/^\d+$/u.test(entry)) {
    return null;
  }
  const pid = Number(entry);
  if (pid === process.pid) {
    return null;
  }
  const cmdline = await readFile(`/proc/${entry}/cmdline`, "utf8").catch(
    () => null,
  );
  if (cmdline === null || cmdline === "") {
    return null;
  }
  return cmdline.split("\0").filter((arg) => arg !== "");
}

async function terminate(pid: number): Promise<boolean> {
  if (!(await isAlive(pid))) {
    return true;
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return !(await isAlive(pid));
  }
  if (await waitForExit(pid, stopTimeoutMs)) {
    return true;
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    return !(await isAlive(pid));
  }
  return await waitForExit(pid, stopTimeoutMs);
}

async function waitForExit(pid: number, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isAlive(pid))) {
      return true;
    }
    await sleep(processPollMs);
  }
  return !(await isAlive(pid));
}

async function isAlive(pid: number): Promise<boolean> {
  if (await isZombie(pid)) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return !isGoneError(error) && !isPermissionError(error);
  }
}

async function isZombie(pid: number): Promise<boolean> {
  const stat = await readFile(`/proc/${String(pid)}/stat`, "utf8").catch(
    () => null,
  );
  if (stat === null) {
    return false;
  }
  const state = processStateFromStat(stat);
  return state === "Z" || state === "X" || state === "x";
}

function isGoneError(error: unknown): boolean {
  return errorCode(error) === "ESRCH";
}

function isPermissionError(error: unknown): boolean {
  return errorCode(error) === "EPERM";
}

function errorCode(error: unknown): string | null {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
    ? error.code
    : null;
}
