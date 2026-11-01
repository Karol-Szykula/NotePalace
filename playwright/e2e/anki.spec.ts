/**
 * Proves the image carries a working Anki: a fresh profile boots, AnkiConnect
 * answers on 127.0.0.1:8765, and the profile is gone once the test ends.
 */
import { expect } from "@playwright/test";
import { test } from "./fixtures";

test("given a fresh Anki profile when the suite starts Anki then AnkiConnect answers", async ({
  anki,
}) => {
  // given
  const expectedApiVersion = 6;
  const expectedDecks = ["Default"];

  // when
  const version = await anki.version();
  const decks = await anki.deckNames();

  // then
  expect(version).toBe(expectedApiVersion);
  expect(decks).toEqual(expectedDecks);
});
