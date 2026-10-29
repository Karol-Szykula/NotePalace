import { normalizeSettings } from "src/conf/normalize-settings";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";

function storedRecord(version: number): unknown {
  return {
    noteLifecycle: {
      101: {
        ...syncedCleanRecord({
          deck: "Biology",
          hash: "h",
          mediaHash: "",
          mod: 100,
        }),
        v: version,
      },
    },
  };
}

test("given a record of the current version when normalized then it survives", () => {
  // given
  const stored = storedRecord(2);

  // when
  const settings = normalizeSettings(stored);

  // then
  expect(settings.noteLifecycle[101]?.lastDeck).toBe("Biology");
});

test("given a record of an older version when normalized then it is dropped", () => {
  // given
  const stored = storedRecord(1);

  // when
  const settings = normalizeSettings(stored);

  // then
  expect(settings.noteLifecycle).toEqual({});
});

test("given a record written before decks were kept when normalized then it is dropped", () => {
  // given
  const stored = {
    noteLifecycle: { 101: { lastHash: "h", lastMod: 100, v: 1 } },
  };

  // when
  const settings = normalizeSettings(stored);

  // then
  expect(Object.keys(settings.noteLifecycle)).toEqual([]);
});
