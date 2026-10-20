/**
 * @jest-environment jsdom
 *
 * The decks CLI reads Anki's deck names and returns them as text or JSON
 * without issuing any mutating Anki action.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData } from "obsidian";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import {
  createDecksCliHandler,
  decksCliFlags,
} from "src/services/commands/decks/cli";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { ankiResponder } from "../../../helpers/anki-responder";
import { errorText, parseFailure, parseSuccess } from "../../../helpers/cli";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();

function handlerWith() {
  return createDecksCliHandler({ anki: new Anki() });
}

function requestedActions(): string[] {
  return responder.state.requests.map((request) => request.action);
}

describe("decksCliFlags", () => {
  test("given the decks command when its flags are described then offers only format", () => {
    // given
    const expectedFlags = ["format"];

    // when
    const flags = decksCliFlags();

    // then
    expect(Object.keys(flags)).toEqual(expectedFlags);
    expect(flags["format"]?.value).toBe("<text|json>");
    expect(flags["format"]?.description).toBe(t("cli.decks.format"));
  });
});

describe("createDecksCliHandler", () => {
  test("given Anki deck names when run with json then returns them sorted", async () => {
    // given
    responder.respondWith({
      decks: { "Medicine::Anatomy": [], Languages: [] },
    });
    const params: CliData = { format: "json" };

    // when
    const output = await handlerWith()(params);

    // then
    expect(parseSuccess<{ decks: string[] }>(output)).toEqual({
      decks: ["Languages", "Medicine::Anatomy"],
    });
    expect(requestedActions()).toEqual(["deckNames"]);
  });

  test("given Anki deck names when run without format then returns one name per line", async () => {
    // given
    responder.respondWith({
      decks: { "Medicine::Anatomy": [], Languages: [] },
    });
    const params: CliData = {};

    // when
    const output = await handlerWith()(params);

    // then
    expect(output).toBe("Languages\nMedicine::Anatomy");
    expect(requestedActions()).toEqual(["deckNames"]);
  });

  test("given no decks when run then reports an empty list", async () => {
    // given
    responder.respondWith({ decks: {} });
    const params: CliData = {};

    // when
    const output = await handlerWith()(params);

    // then
    expect(output).toBe(t("cli.decks.empty"));
  });

  test("given an unknown format when run then returns an invalid-format error without asking Anki", async () => {
    // given
    responder.respondWith({ decks: { Languages: [] } });
    const params: CliData = { format: "yaml" };

    // when
    const output = await handlerWith()(params);

    // then
    expect(output).toBe(
      errorText(
        t("cli.decks.invalidFormat", { format: "yaml" }),
        "invalid_format",
      ),
    );
    expect(requestedActions()).toEqual([]);
  });

  test("given unreachable Anki when run with json then returns the anki-unreachable code", async () => {
    // given
    AnkiConnectMock.setConnectionDown(true);
    const params: CliData = { format: "json" };

    // when
    const output = await handlerWith()(params);

    // then
    expect(parseFailure(output).error).toEqual({
      code: "anki_unreachable",
      message: t("cli.error.ankiUnreachable"),
    });
  });
});
