/**
 * @jest-environment jsdom
 *
 * The import CLI reports format, deck and Anki failures through the stable
 * in-band error envelope.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { createImportCliHandler } from "src/services/commands/import/cli";
import { t } from "src/i18n";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { errorText, parseFailure } from "../../../helpers/cli";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function handlerWith() {
  return createImportCliHandler({
    anki: new Anki(),
    save: jest.fn(async (): Promise<void> => undefined),
    settings: createSettings(),
    vault: vaultWith({}),
    yaml: jsonEngine,
  });
}

describe("createImportCliHandler errors", () => {
  test("given an unknown format when run then returns invalid-format", async () => {
    // given
    const handler = handlerWith();
    const params: CliData = { deck: "Languages", format: "yaml" };

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(
      errorText(
        t("cli.import.invalidFormat", { format: "yaml" }),
        "invalid_format",
      ),
    );
  });

  test("given no deck when run then returns deck-missing", async () => {
    // given
    const handler = handlerWith();
    const params: CliData = {};

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(errorText(t("cli.import.deckMissing"), "deck_missing"));
  });

  test("given an unknown deck when run with json then returns deck-not-found", async () => {
    // given
    AnkiConnectMock.respondWith([]);
    const handler = handlerWith();
    const params: CliData = { deck: "Missing", format: "json" };

    // when
    const output = await handler(params);

    // then
    expect(parseFailure(output).error).toEqual({
      code: "deck_not_found",
      message: t("cli.import.deckNotFound", { deck: "Missing" }),
    });
  });

  test("given unreachable Anki when run with json then returns anki-unreachable", async () => {
    // given
    AnkiConnectMock.setConnectionDown(true);
    const handler = handlerWith();
    const params: CliData = { deck: "Languages", format: "json" };

    // when
    const output = await handler(params);

    // then
    expect(parseFailure(output).error).toEqual({
      code: "anki_unreachable",
      message: t("cli.error.ankiUnreachable"),
    });
  });
});
