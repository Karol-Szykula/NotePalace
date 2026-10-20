import type { CliData } from "obsidian";
import { t, type MessageKey } from "src/i18n";

const defaultFormat = "text";
export const dryRunFlag = "dry-run";
export const forceFlag = "force";
export const formatFlag = "format";
const jsonIndent = 2;

export type OutputFormat = "json" | "text";

export function requestedFormat(
  params: CliData,
  invalidFormatKey: MessageKey,
): OutputFormat {
  const format = params[formatFlag] ?? defaultFormat;
  if (format !== "text" && format !== "json") {
    throw new Error(t(invalidFormatKey, { format }));
  }
  return format;
}

export function isDryRun(params: CliData): boolean {
  return params[dryRunFlag] === "true";
}

export function isForce(params: CliData): boolean {
  return params[forceFlag] === "true";
}

function mapAwareReplacer(_key: string, item: unknown): unknown {
  return item instanceof Map
    ? Object.fromEntries(item as Map<string, unknown>)
    : item;
}

export function jsonOutput(value: unknown): string {
  return JSON.stringify(value, mapAwareReplacer, jsonIndent);
}
