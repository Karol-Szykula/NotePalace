/**
 * @jest-environment jsdom
 *
 * The export CLI reports malformed scopes and empty selections in-band,
 * before it can write to Anki or the vault.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData, Vault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { createExportCliHandler } from "src/services/commands/export/cli";
import type { CliErrorCode } from "src/services/commands/cli";
import { t } from "src/i18n";
import { errorText, parseFailure } from "../../../helpers/cli";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";

const folder = "Languages";

function noteBlock(front: string): string {
  return `\`\`\`note-form\n${JSON.stringify({
    back: "A",
    front,
    tags: "",
  })}\n\`\`\`\n`;
}

function handlerWith(vault: Vault) {
  return createExportCliHandler({
    anki: new Anki(),
    save: jest.fn(async (): Promise<void> => undefined),
    settings: createSettings(),
    vault,
    yaml: jsonEngine,
  });
}

const invalidRuns: Array<[string, CliData, CliErrorCode, string]> = [
  [
    "an invalid format",
    { format: "yaml", path: folder },
    "invalid_format",
    t("cli.export.invalidFormat", { format: "yaml" }),
  ],
  ["no scope", {}, "scope_missing", t("cli.export.scopeMissing")],
  [
    "both scopes",
    { deck: folder, path: folder },
    "scope_conflict",
    t("cli.export.scopeConflict"),
  ],
  [
    "a slash-only path",
    { path: "/" },
    "path_invalid",
    t("cli.export.pathInvalid", { path: "/" }),
  ],
];

describe("createExportCliHandler errors", () => {
  test.each(invalidRuns)(
    "given %s when run then returns its code and message",
    async (_name, params, code, message) => {
      // given
      const handler = handlerWith(
        vaultWith({ [`${folder}/Q.md`]: noteBlock("Q") }),
      );

      // when
      const output = await handler(params);

      // then
      expect(output).toBe(errorText(message, code));
    },
  );

  test("given a folder without note blocks when run then returns no-blocks", async () => {
    // given
    const handler = handlerWith(vaultWith({ "Other/Q.md": noteBlock("Q") }));
    const params: CliData = { path: folder };

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(
      errorText(
        t("cli.export.noBlocks", { scope: "path=Languages" }),
        "no_blocks",
      ),
    );
  });

  test("given both scopes when run with json then returns the JSON error envelope", async () => {
    // given
    const handler = handlerWith(
      vaultWith({ [`${folder}/Q.md`]: noteBlock("Q") }),
    );
    const params: CliData = {
      deck: folder,
      format: "json",
      path: folder,
    };

    // when
    const output = await handler(params);

    // then
    expect(parseFailure(output).error).toEqual({
      code: "scope_conflict",
      message: t("cli.export.scopeConflict"),
    });
  });
});
