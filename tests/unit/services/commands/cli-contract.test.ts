/**
 * @jest-environment jsdom
 *
 * Every CLI command shares one success envelope, one error envelope and one
 * mapping from typed or unexpected failures to stable error codes.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData } from "obsidian";
import { t } from "src/i18n";
import { AnkiError } from "src/services/anki/transport";
import {
  CliError,
  formatCliError,
  jsonSuccess,
  withCliErrors,
} from "src/services/commands/cli";
import { errorText, parseFailure, parseSuccess } from "../../../helpers/cli";
import { logger } from "src/services/logger";

afterEach(() => {
  jest.restoreAllMocks();
});

test("given command data when rendered for json then wraps it in ok-data", () => {
  // given
  const data = { decks: ["Languages"] };

  // when
  const output = jsonSuccess(data);

  // then
  expect(parseSuccess(output)).toEqual(data);
});

test("given a typed CLI error when rendered for json then returns its stable code", () => {
  // given
  const error = new CliError("no_blocks", "No blocks.");

  // when
  const output = formatCliError("json", error);

  // then
  expect(parseFailure(output).error).toEqual({
    code: "no_blocks",
    message: "No blocks.",
  });
});

test("given a typed CLI error when rendered as text then prefixes Error and keeps the code", () => {
  // given
  const error = new CliError("scope_missing", "Missing scope.");

  // when
  const output = formatCliError("text", error);

  // then
  expect(output).toBe(errorText("Missing scope.", "scope_missing"));
  expect(output.startsWith("Error:")).toBe(true);
});

test("given unreachable Anki when rendered then names the cause", () => {
  // given
  const error = new AnkiError("unreachable", "failed to issue request");

  // when
  const output = formatCliError("json", error);

  // then
  expect(parseFailure(output).error).toEqual({
    code: "anki_unreachable",
    message: t("cli.error.ankiUnreachable"),
  });
});

test("given a failed Anki action when rendered then names the cause and message", () => {
  // given
  const error = new AnkiError("action", "boom");

  // when
  const output = formatCliError("json", error);

  // then
  expect(parseFailure(output).error).toEqual({
    code: "anki_error",
    message: t("cli.error.ankiAction", { message: "boom" }),
  });
});

test("given an unexpected error when rendered then maps it to command-failed", () => {
  // given
  const error = new Error("boom");

  // when
  const output = formatCliError("json", error);

  // then
  expect(parseFailure(output).error).toEqual({
    code: "command_failed",
    message: t("cli.error.commandFailed", { message: "boom" }),
  });
});

test("given a throwing handler when wrapped then it returns the error envelope", async () => {
  // given
  const handler = withCliErrors(async () => {
    throw new CliError("no_imports", "No imports.");
  });
  const jsonParams: CliData = { format: "json" };

  // when
  const json = await handler(jsonParams);
  const text = await handler({});

  // then
  expect(parseFailure(json).error).toEqual({
    code: "no_imports",
    message: "No imports.",
  });
  expect(text).toBe(errorText("No imports.", "no_imports"));
});

test("given an unexpected wrapped failure when run then logs it", async () => {
  // given
  const log = jest.spyOn(logger, "error").mockImplementation(() => {});
  const error = new Error("boom");
  const handler = withCliErrors(async () => {
    throw error;
  });

  // when
  await handler({});

  // then
  expect(log).toHaveBeenCalledWith("CLI command failed", error);
});

test("given a typed wrapped failure when run then keeps it out of the log", async () => {
  // given
  const log = jest.spyOn(logger, "error").mockImplementation(() => {});
  const cliHandler = withCliErrors(async () => {
    throw new CliError("no_blocks", "No blocks.");
  });
  const ankiHandler = withCliErrors(async () => {
    throw new AnkiError("action", "boom");
  });

  // when
  await cliHandler({});
  await ankiHandler({});

  // then
  expect(log).not.toHaveBeenCalled();
});
