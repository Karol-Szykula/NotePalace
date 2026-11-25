import { normalizeSettings } from "src/conf/normalize-settings";

describe("normalizeSettings", () => {
  test("given no stored data when normalized then every default is present", () => {
    // given
    const stored: unknown = null;

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings).toEqual({
      ankiConnectPermission: false,
      ankiConnectUrl: "http://127.0.0.1:8765",
      ankiDeck: "",
      fieldMappings: {},
      isImportNewNotesEnabled: true,
      noteLifecycle: {},
      rootFolder: "",
    });
  });

  test("given a stored AnkiConnect URL when normalized then it is kept", () => {
    // given
    const stored: unknown = { ankiConnectUrl: "http://10.0.0.5:9000" };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.ankiConnectUrl).toBe("http://10.0.0.5:9000");
  });

  test("given a whitespace-padded AnkiConnect URL when normalized then it is trimmed", () => {
    // given
    const stored: unknown = { ankiConnectUrl: "  http://10.0.0.5:9000  " };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.ankiConnectUrl).toBe("http://10.0.0.5:9000");
  });

  test("given a malformed AnkiConnect URL when normalized then the default is used", () => {
    // given
    const malformed = ["8765", "not a url", "ws://10.0.0.5:9000", "  "];

    // when
    const normalized = malformed.map(
      (value) => normalizeSettings({ ankiConnectUrl: value }).ankiConnectUrl,
    );

    // then
    expect(normalized).toEqual(malformed.map(() => "http://127.0.0.1:8765"));
  });

  test("given an empty or missing AnkiConnect URL when normalized then the default is used", () => {
    // given
    const emptyStored: unknown = { ankiConnectUrl: "" };
    const missingStored: unknown = {};

    // when
    const empty = normalizeSettings(emptyStored);
    const missing = normalizeSettings(missingStored);

    // then
    expect(empty.ankiConnectUrl).toBe("http://127.0.0.1:8765");
    expect(missing.ankiConnectUrl).toBe("http://127.0.0.1:8765");
  });

  test("given stored records replaced by null when normalized then they become empty records", () => {
    // given
    const stored: unknown = { noteLifecycle: null };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.noteLifecycle).toEqual({});
  });

  test("given a current record without its values when normalized then it is dropped", () => {
    // given
    const stored: unknown = { noteLifecycle: { 101: { v: 2 } } };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.noteLifecycle).toEqual({});
  });

  test("given a stored record that is not an object when normalized then it is dropped", () => {
    // given
    const stored: unknown = { noteLifecycle: { 101: null, 102: 7 } };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.noteLifecycle).toEqual({});
  });

  test("given stored values of the wrong type when normalized then the defaults win", () => {
    // given
    const stored: unknown = {
      rootFolder: 7,
      ankiConnectPermission: "yes",
    };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.rootFolder).toBe("");
    expect(settings.ankiConnectPermission).toBe(false);
  });

  test("given stored values of the right type when normalized then they survive", () => {
    // given
    const stored = {
      ankiConnectPermission: true,
      ankiDeck: "Languages::French",
      rootFolder: "notes",
    };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.ankiConnectPermission).toBe(true);
    expect(settings.ankiDeck).toBe("Languages::French");
    expect(settings.rootFolder).toBe("notes");
  });

  test("given a padded deck name with empty segments when normalized then it is clean", () => {
    // given
    const stored: unknown = { ankiDeck: "  Languages:: ::French::  " };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.ankiDeck).toBe("Languages::French");
  });

  test("given a stored deck name of the wrong type when normalized then it is empty", () => {
    // given
    const stored: unknown = { ankiDeck: 7 };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.ankiDeck).toBe("");
  });

  test("given a padded vault folder when normalized then it is trimmed", () => {
    // given
    const stored: unknown = { rootFolder: "  notes  " };

    // when
    const settings = normalizeSettings(stored);

    // then
    expect(settings.rootFolder).toBe("notes");
  });
});
