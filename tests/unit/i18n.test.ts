import { plural, t } from "src/i18n";
import { resolveMessage, resolvePlural } from "src/i18n/messages";

describe("i18n core", () => {
  describe("resolveMessage", () => {
    test("given a key with a param when resolved then the param is interpolated", () => {
      // given
      const key = "syncDialog.applying";
      const params = { applied: 2, total: 5 };

      // when
      const message = resolveMessage("en", key, params);

      // then
      expect(message).toBe("Applying 2 of 5");
    });

    test("given an unknown key when resolved then the key is returned", () => {
      // given
      const key = "nonexistent.key";

      // when
      const message = resolveMessage("en", key);

      // then
      expect(message).toBe("nonexistent.key");
    });

    test("given a missing param when resolved then it renders empty", () => {
      // given
      const key = "syncDialog.applying";

      // when
      const message = resolveMessage("en", key, { applied: 2 });

      // then
      expect(message).toBe("Applying 2 of ");
    });
  });

  describe("resolvePlural", () => {
    test("given count 1 when resolved then the singular form is used", () => {
      // given
      const baseKey = "syncDialog.changes";
      const count = 1;

      // when
      const message = resolvePlural("en", baseKey, count);

      // then
      expect(message).toBe("1 change");
    });

    test("given count above 1 when resolved then the plural form is used", () => {
      // given
      const baseKey = "syncDialog.changes";
      const count = 5;

      // when
      const message = resolvePlural("en", baseKey, count);

      // then
      expect(message).toBe("5 changes");
    });
  });

  describe("t and plural", () => {
    test("given a key when translated then the english catalog value is used", () => {
      // given
      const key = "syncDialog.applying";
      const params = { applied: 3, total: 4 };

      // when
      const message = t(key, params);

      // then
      expect(message).toBe("Applying 3 of 4");
    });

    test("given a plural base when translated then the count form is used", () => {
      // given
      const baseKey = "syncDialog.changes";
      const count = 2;

      // when
      const message = plural(baseKey, count);

      // then
      expect(message).toBe("2 changes");
    });
  });
});
