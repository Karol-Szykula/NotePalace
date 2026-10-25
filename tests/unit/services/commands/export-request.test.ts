/**
 * @jest-environment jsdom
 *
 * Export scope is resolved before planning: a path recurses, a deck matches
 * its exact folder mapping, ignored folders stay out and force selects only
 * the block ids inside the chosen scope.
 */
import "obsidian-test-mocks/jest-setup";
import { t } from "src/i18n";
import {
  buildExportRequest,
  scanExportScope,
  scopeLabel,
  type ExportScope,
} from "src/services/commands/export/request";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";

function noteBlock(front: string, id?: number): string {
  return `\`\`\`note-form\n${JSON.stringify({
    back: "A",
    front,
    ...(id === undefined ? {} : { id }),
    tags: "",
  })}\n\`\`\`\n`;
}

async function scannedPaths(
  files: Record<string, string>,
  scope: ExportScope,
  ignoredDirectories = "",
): Promise<string[]> {
  const scan = await scanExportScope(
    vaultWith(files),
    ignoredDirectories,
    scope,
    jsonEngine,
  );
  return scan.locations.map((location) => location.file.path).sort();
}

describe("scanExportScope", () => {
  test("given a folder path when scanned then includes nested blocks but not a similar prefix", async () => {
    // given
    const files = {
      "Languages/Anatomy/Q2.md": noteBlock("Q2"),
      "Languages/Q.md": noteBlock("Q"),
      "Languages2/Q3.md": noteBlock("Q3"),
    };
    const expectedPaths = ["Languages/Anatomy/Q2.md", "Languages/Q.md"];
    const scope: ExportScope = { kind: "path", path: "Languages" };

    // when
    const paths = await scannedPaths(files, scope);

    // then
    expect(paths).toEqual([...expectedPaths].sort());
  });

  test("given an ignored folder when scanned then leaves its blocks out", async () => {
    // given
    const files = {
      "Languages/Q.md": noteBlock("Q"),
      "Languages/ignored/Q2.md": noteBlock("Q2"),
    };
    const scope: ExportScope = { kind: "path", path: "Languages" };

    // when
    const paths = await scannedPaths(files, scope, "Languages/ignored");

    // then
    expect(paths).toEqual(["Languages/Q.md"]);
  });

  test("given a deck when scanned then matches its folder without its subdecks", async () => {
    // given
    const files = {
      "Medicine/Anatomy/Q2.md": noteBlock("Q2"),
      "Medicine/Q.md": noteBlock("Q"),
      "Medicine2/Q3.md": noteBlock("Q3"),
    };
    const scope: ExportScope = { deckName: "Medicine", kind: "deck" };

    // when
    const paths = await scannedPaths(files, scope);

    // then
    expect(paths).toEqual(["Medicine/Q.md"]);
  });

  test("given a deck name with a slash when scanned then matches the sanitized folder", async () => {
    // given
    const files = {
      "CCNA/Day 03 TCP-IP Suite/Q.md": noteBlock("Q"),
    };
    const scope: ExportScope = {
      deckName: "CCNA::Day 03 TCP/IP Suite",
      kind: "deck",
    };

    // when
    const paths = await scannedPaths(files, scope);

    // then
    expect(paths).toEqual(["CCNA/Day 03 TCP-IP Suite/Q.md"]);
  });

  test("given a scope with no blocks when scanned then rejects with its label", async () => {
    // given
    const files = { "Other/Q.md": noteBlock("Q") };
    const scope: ExportScope = { kind: "path", path: "Languages" };
    const run = scanExportScope(vaultWith(files), "", scope, jsonEngine);

    // when
    const rejected = expect(run).rejects.toThrow(
      t("cli.export.noBlocks", { scope: scopeLabel(scope) }),
    );

    // then
    await rejected;
  });
});

describe("buildExportRequest", () => {
  test("given a scoped scan when force is on then selects every block id", async () => {
    // given
    const files = {
      "Languages/Q1.md": noteBlock("Q1", 101),
      "Languages/Q2.md": noteBlock("Q2", 102),
    };
    const scan = await scanExportScope(
      vaultWith(files),
      "",
      { kind: "path", path: "Languages" },
      jsonEngine,
    );

    // when
    const request = buildExportRequest(scan, {
      force: true,
      ignoredDirectories: "",
      scope: { kind: "path", path: "Languages" },
    });

    // then
    expect(request.decisions).toEqual({ 101: true, 102: true });
    expect(request.forcedNoteIds).toEqual([101, 102]);
  });

  test("given a scoped scan without force when built then forces no note", async () => {
    // given
    const files = { "Languages/Q1.md": noteBlock("Q1", 101) };
    const scan = await scanExportScope(
      vaultWith(files),
      "",
      { kind: "path", path: "Languages" },
      jsonEngine,
    );

    // when
    const request = buildExportRequest(scan, {
      force: false,
      ignoredDirectories: "",
      scope: { kind: "path", path: "Languages" },
    });

    // then
    expect(request.forcedNoteIds).toEqual([]);
  });
});
