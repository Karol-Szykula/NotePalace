/**
 * @jest-environment jsdom
 *
 * Contract: one update call sends one deck change per deck, with the cards of
 * the notes that belong to it.
 */
import "obsidian-test-mocks/jest-setup";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { Anki } from "src/services/anki/anki";
import { AnkiConnectMock } from "../../../mocks/anki-connect";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

interface SubAction {
  action: string;
  params: Record<string, unknown>;
}

function note(
  deckName: string,
  noteId: number,
  cards: number[],
): CustomMappedNote {
  return new CustomMappedNote({
    modelName: "Basic",
    cards,
    deckName,
    fields: { Back: "A", Front: "Q" },
    noteId,
    reversed: false,
    tags: [],
  });
}

function deckChanges(): Record<string, unknown>[] {
  return AnkiConnectMock.requests
    .filter((request) => request.action === "multi")
    .flatMap((request) => request.params["actions"] as SubAction[])
    .filter((sub) => sub.action === "changeDeck")
    .map((sub) => sub.params);
}

describe("updateNotes deck changes", () => {
  test("given notes in two decks when updated then each deck gets its own cards", async () => {
    // given
    AnkiConnectMock.respondWith([null, null, null, null]);
    const notes = [note("Alpha", 1, [10]), note("Beta", 2, [20, 21])];

    // when
    await new Anki().updateNotes(notes);

    // then
    expect(deckChanges()).toEqual([
      { cards: [10], deck: "Alpha" },
      { cards: [20, 21], deck: "Beta" },
    ]);
  });

  test("given two notes in one deck when updated then they share one deck change", async () => {
    // given
    AnkiConnectMock.respondWith([null, null, null]);
    const notes = [note("Alpha", 1, [10]), note("Alpha", 2, [20])];

    // when
    await new Anki().updateNotes(notes);

    // then
    expect(deckChanges()).toEqual([{ cards: [10, 20], deck: "Alpha" }]);
  });
});
