import path from "node:path";
import { ManualUsageError } from "./fixtures";

export interface ManualArgs {
  readonly isKeep: boolean;
  readonly selector?: string;
}

export function parseManualArgs(args: readonly string[]): ManualArgs {
  const selectors: string[] = [];
  let isKeep = false;
  for (const arg of args) {
    if (arg === "--keep") {
      isKeep = true;
      continue;
    }
    if (arg.startsWith("--")) {
      throw new ManualUsageError(`unknown option ${arg}`);
    }
    selectors.push(arg);
  }
  if (selectors.length > 1) {
    throw new ManualUsageError("expected at most one scenario");
  }
  return {
    isKeep,
    ...(selectors[0] === undefined ? {} : { selector: selectors[0] }),
  };
}

export function processIdsForSession(
  cmdlines: ReadonlyMap<number, readonly string[]>,
  root: string,
): number[] {
  return [...cmdlines.entries()]
    .filter(([, args]) => isSessionArgs(args, root))
    .map(([pid]) => pid);
}

function isSessionArgs(args: readonly string[], root: string): boolean {
  const ankiBase = path.join(root, "anki");
  const obsidianData = path.join(root, "vault-root", "obsidian");
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === undefined) {
      continue;
    }
    if (arg === "-b" && args[index + 1] === ankiBase) {
      return true;
    }
    const obsidianArgument = `--user-data-dir=${obsidianData}`;
    if (arg === obsidianArgument) {
      return true;
    }
    const obsidianIndex = arg.indexOf(obsidianArgument);
    if (
      obsidianIndex >= 0 &&
      isArgumentBoundary(arg[obsidianIndex + obsidianArgument.length]) &&
      arg.includes("/obsidian/app.asar")
    ) {
      return true;
    }
  }
  return false;
}

function isArgumentBoundary(value: string | undefined): boolean {
  return value === undefined || value === " " || value === "\t";
}

export function processStateFromStat(stat: string): string {
  const close = stat.lastIndexOf(")");
  return close < 0 ? "" : stat.slice(close + 2, close + 3);
}

export function sessionRootFor(repoRoot: string): string {
  return path.join(repoRoot, "node_modules", ".cache", "manual", "session");
}
