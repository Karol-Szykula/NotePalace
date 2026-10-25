/**
 * @jest-environment jsdom
 *
 * Contract: an export run touches only the scope it was given, never the whole
 * vault.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { executeExport } from "src/services/commands/export/deck";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { ankiResponder } from "../../../helpers/anki-responder";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";
import { jsonEngine } from "../../../helpers/json-engine";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();

const vaultOnlyBlock = [
  "```note-form",
  "{",
  '"front": "What is 2+2?",',
  '"back": "4",',
  '"tags": ""',
  "}",
  "```",
].join("\n");

function exportedDecks(): (string | undefined)[] {
  return responder.state.requests
    .filter((request) => request.action === "addNotes")
    .flatMap((request) => {
      const params = request.params as { notes?: { deckName?: string }[] };
      return (params.notes ?? []).map((note) => note.deckName);
    });
}

describe("executeExport scope", () => {
  test("given notes in two decks when exported with one deck in scope then only that deck is written to Anki", async () => {
    // given
    responder.respondWith();
    const vault = vaultWith({
      "Languages/What-is-2-2.md": vaultOnlyBlock,
      "Science/Other.md": vaultOnlyBlock,
    });

    // when
    const report = await executeExport(
      new Anki(),
      vault,
      createSettings(),
      {
        ignoredDirectories: "",
        previewStatuses: undefined,
        scope: { deckName: "Languages", kind: "deck" },
      },
      jsonEngine,
    );

    // then
    expect(report.created).toBe(1);
    expect(exportedDecks()).toEqual(["Languages"]);
  });

  test("given a nested deck in scope when exported then its subdeck notes are written too", async () => {
    // given
    responder.respondWith();
    const vault = vaultWith({
      "Languages/Russian/Privet.md": vaultOnlyBlock,
    });

    // when
    const report = await executeExport(
      new Anki(),
      vault,
      createSettings(),
      {
        ignoredDirectories: "",
        previewStatuses: undefined,
        scope: { deckName: "Languages::Russian", kind: "deck" },
      },
      jsonEngine,
    );

    // then
    expect(report.created).toBe(1);
    expect(exportedDecks()).toEqual(["Languages::Russian"]);
  });
});
