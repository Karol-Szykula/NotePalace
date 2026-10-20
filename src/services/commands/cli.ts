import type { CliData, CliHandler } from "obsidian";
import { t, type MessageKey } from "src/i18n";
import { AnkiError, describeUnknown } from "src/services/anki/transport";
import { logger } from "src/services/logger";

const defaultFormat = "text";
export const dryRunFlag = "dry-run";
export const forceFlag = "force";
export const formatFlag = "format";
const jsonIndent = 2;

export type OutputFormat = "json" | "text";

export type CliErrorCode =
  | "invalid_format"
  | "deck_missing"
  | "deck_not_found"
  | "scope_missing"
  | "scope_conflict"
  | "path_invalid"
  | "no_blocks"
  | "no_imports"
  | "anki_unreachable"
  | "anki_error"
  | "command_failed";

interface CliErrorBody {
  code: CliErrorCode;
  message: string;
}

export interface CliFailure {
  error: CliErrorBody;
  ok: false;
}

export interface CliSuccess<T> {
  data: T;
  ok: true;
}

export class CliError extends Error {
  readonly code: CliErrorCode;

  constructor(code: CliErrorCode, message: string) {
    super(message);
    this.name = "CliError";
    this.code = code;
  }
}

export function requestedFormat(
  params: CliData,
  invalidFormatKey: MessageKey,
): OutputFormat {
  const format = params[formatFlag] ?? defaultFormat;
  if (format !== "text" && format !== "json") {
    throw new CliError("invalid_format", t(invalidFormatKey, { format }));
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

function jsonOutput(value: unknown): string {
  return JSON.stringify(value, mapAwareReplacer, jsonIndent);
}

export function jsonSuccess(data: unknown): string {
  const success: CliSuccess<unknown> = { data, ok: true };
  return jsonOutput(success);
}

function ankiErrorBody(error: AnkiError): CliErrorBody {
  if (error.kind === "unreachable") {
    return {
      code: "anki_unreachable",
      message: t("cli.error.ankiUnreachable"),
    };
  }
  return {
    code: "anki_error",
    message: t("cli.error.ankiAction", { message: error.message }),
  };
}

function errorBody(error: unknown): CliErrorBody {
  if (error instanceof CliError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof AnkiError) {
    return ankiErrorBody(error);
  }
  return {
    code: "command_failed",
    message: t("cli.error.commandFailed", {
      message: describeUnknown(error),
    }),
  };
}

export function formatCliError(format: OutputFormat, error: unknown): string {
  const body = errorBody(error);
  if (format === "json") {
    const failure: CliFailure = { error: body, ok: false };
    return jsonOutput(failure);
  }
  return t("cli.error.text", { code: body.code, message: body.message });
}

function failureFormat(params: CliData): OutputFormat {
  return params[formatFlag] === "json" ? "json" : "text";
}

function isExpectedFailure(error: unknown): boolean {
  return error instanceof CliError || error instanceof AnkiError;
}

export function withCliErrors(handler: CliHandler): CliHandler {
  return async (params) => {
    const format = failureFormat(params);
    try {
      return await handler(params);
    } catch (error) {
      if (!isExpectedFailure(error)) {
        logger.error("CLI command failed", error);
      }
      return formatCliError(format, error);
    }
  };
}
