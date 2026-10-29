/**
 * @jest-environment jsdom
 *
 * App.createConfigured__ touches DOM globals.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { TFile as ObsidianTFile, Vault as ObsidianVault } from "obsidian";
import { t } from "src/i18n";
import {
  forgetRecordsWithoutFiles,
  formatPurgeLedgerReport,
  type PurgeLedgerReport,
} from "src/services/vault/records";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import type { ISettings } from "src/conf/settings";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";

function formBlock(front: string, id: number): string {
  return [
    "```note-form",
    "{",
    `"front": "${front}",`,
    '"back": "A",',
    `"tags": "",`,
    `"id": ${id}`,
    "}",
    "```",
  ].join("\n");
}

function brokenBlock(id: number): string {
  return [
    "```note-form",
    "{",
    '"front": "Broken",',
    '"back": "A"',
    `"tags": "",`,
    `"id": ${id}`,
    "}",
    "```",
  ].join("\n");
}

async function purgeWith(
  files: Record<string, string>,
  noteIds: number[],
): Promise<{ report: PurgeLedgerReport; settings: ISettings }> {
  const app = App.createConfigured__({ files });
  const noteLifecycle: ISettings["noteLifecycle"] = {};
  for (const noteId of noteIds) {
    noteLifecycle[noteId] = syncedCleanRecord({
      deck: "",
      hash: "hash",
      mediaHash: "",
      mod: 100,
      updatedAt: 0,
    });
  }
  const settings = createSettings({ noteLifecycle });
  const report = await forgetRecordsWithoutFiles(
    app.vault as unknown as ObsidianVault,
    settings,
    jsonEngine,
  );
  return { report, settings };
}

async function readAllFiles(
  vault: ObsidianVault,
): Promise<Record<string, string>> {
  const contents: Record<string, string> = {};
  for (const file of vault.getMarkdownFiles()) {
    contents[file.path] = await vault.read(file as unknown as ObsidianTFile);
  }
  return contents;
}

describe("forgetRecordsWithoutFiles", () => {
  test("given a record whose file is gone when the ledger is purged then it is forgotten", async () => {
    // given
    const files: Record<string, string> = {};

    // when
    const { report, settings } = await purgeWith(files, [201]);

    // then
    expect(report).toMatchObject({ forgotten: 1, kept: 0 });
    expect(settings.noteLifecycle).toEqual({});
  });

  test("given a record with a deletion tombstone and no file when the ledger is purged then the tombstone is forgotten with it", async () => {
    // given
    const app = App.createConfigured__({ files: {} });
    const settings = createSettings({
      noteLifecycle: {
        404: {
          ...syncedCleanRecord({
            deck: "",
            hash: "hash",
            mediaHash: "",
            mod: 100,
            updatedAt: 0,
          }),
          deletedAt: 50,
        },
      },
    });

    // when
    const report = await forgetRecordsWithoutFiles(
      app.vault as unknown as ObsidianVault,
      settings,
      jsonEngine,
    );

    // then
    expect(report).toMatchObject({ forgotten: 1 });
    expect(settings.noteLifecycle[404]).toBeUndefined();
  });

  test("given a record whose block is gone from a living file when the ledger is purged then it is forgotten", async () => {
    // given
    const files = { "Languages/Other-203.md": `${formBlock("Kept", 203)}\n` };

    // when
    const { report, settings } = await purgeWith(files, [202, 203]);

    // then
    expect(report).toMatchObject({ forgotten: 1, kept: 1 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["203"]);
  });

  test("given a record whose note exists when the ledger is purged then it is kept", async () => {
    // given
    const files = { "Languages/Kept-301.md": `${formBlock("Kept", 301)}\n` };

    // when
    const { report, settings } = await purgeWith(files, [301]);

    // then
    expect(report).toMatchObject({ forgotten: 0, kept: 1 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["301"]);
  });

  test("given a record whose block cannot be read when the ledger is purged then it is kept and counted as unreadable", async () => {
    // given
    const files = { "Languages/Broken-601.md": `${brokenBlock(601)}\n` };

    // when
    const { report, settings } = await purgeWith(files, [601]);

    // then
    expect(report).toMatchObject({ forgotten: 0, unreadable: 1 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["601"]);
  });

  test("given records and files when the ledger is purged then no file is created, deleted or modified", async () => {
    // given
    const app = App.createConfigured__({
      files: {
        "Languages/Kept-301.md": `${formBlock("Kept", 301)}\n`,
        "Languages/Plain.md": "plain notes without a block\n",
      },
    });
    const settings = createSettings({
      noteLifecycle: {
        201: syncedCleanRecord({
          deck: "",
          hash: "hash",
          mediaHash: "",
          mod: 100,
          updatedAt: 0,
        }),
        301: syncedCleanRecord({
          deck: "",
          hash: "hash",
          mediaHash: "",
          mod: 100,
          updatedAt: 0,
        }),
      },
    });
    const vault = app.vault as unknown as ObsidianVault;
    const before = await readAllFiles(vault);

    // when
    await forgetRecordsWithoutFiles(vault, settings, jsonEngine);

    // then
    expect(await readAllFiles(vault)).toEqual(before);
  });

  test("given a record whose file holds two blocks when the ledger is purged then it is kept and counted as invalid", async () => {
    // given
    const files = {
      "Languages/Shared-501.md": `${formBlock("A", 501)}\n${formBlock("B", 502)}\n`,
    };

    // when
    const { report, settings } = await purgeWith(files, [501]);

    // then
    expect(report).toMatchObject({ forgotten: 0, invalid: 1 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["501"]);
  });

  test("given a record whose id appears in two files when the ledger is purged then it is kept and counted as duplicated", async () => {
    // given
    const files = {
      "Languages/A-501.md": `${formBlock("A", 501)}\n`,
      "Languages/B-501.md": `${formBlock("B", 501)}\n`,
    };

    // when
    const { report, settings } = await purgeWith(files, [501]);

    // then
    expect(report).toMatchObject({ duplicated: 1, forgotten: 0 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["501"]);
  });

  test("given a record outside the root when the ledger is purged then it is kept and counted as out of scope", async () => {
    // given
    const app = App.createConfigured__({
      files: { "Archive/Kept-501.md": `${formBlock("Kept", 501)}\n` },
    });
    const settings = createSettings({
      noteLifecycle: {
        501: syncedCleanRecord({
          deck: "",
          hash: "hash",
          mediaHash: "",
          mod: 100,
          updatedAt: 0,
        }),
      },
      rootFolder: "Notes",
    });

    // when
    const report = await forgetRecordsWithoutFiles(
      app.vault as unknown as ObsidianVault,
      settings,
      jsonEngine,
    );

    // then
    expect(report).toMatchObject({ forgotten: 0, outOfScope: 1 });
    expect(Object.keys(settings.noteLifecycle)).toEqual(["501"]);
  });
});

describe("formatPurgeLedgerReport", () => {
  test("given forgotten records when formatted then says how many and what the wizard can import again", () => {
    // given
    const report = {
      duplicated: 0,
      forgotten: 12,
      invalid: 0,
      kept: 28,
      outOfScope: 3,
      unreadable: 1,
    };

    // when
    const text = formatPurgeLedgerReport(report);

    // then
    expect(text).toBe(
      t("report.purgeLedger", {
        duplicated: "",
        forgotten: 12,
        invalid: "",
        kept: 28,
        outOfScope: t("report.purgeOutOfScope", { count: 3 }),
        unreadable: t("report.purgeUnreadable", { count: 1 }),
      }),
    );
  });
});
