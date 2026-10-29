/**
 * @jest-environment jsdom
 *
 * App.createConfigured__ touches DOM globals.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { defaultSettings } from "src/conf/defaults";
import { loadPack, notePackVersion, savePack } from "src/services/notes/packs";
import type { NotePack } from "src/services/notes/packs";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { formatResetReport, resetPluginData } from "src/dev/reset-data";
import { t } from "src/i18n";
import { createSettings } from "../../helpers/settings";

function mockVault(files: Record<string, string> = {}): ObsidianVault {
  const app = App.createConfigured__({ files });
  return app.vault as unknown as ObsidianVault;
}

function customPack(): NotePack {
  return {
    packVersion: notePackVersion,
    modelName: "My Model",
    mapping: { Question: "Front" },
    formTemplate: {
      layout: "basic",
      model: "My Model",
      primaryKey: "front",
      primaryLabelKey: "noteForm.front",
      secondaryKey: "back",
      secondaryLabelKey: "noteForm.back",
    },
  };
}

describe("resetPluginData", () => {
  test("given settings with records and field mappings when reset then every setting is back to its default", async () => {
    // given
    const settings = createSettings({
      ankiConnectPermission: true,
      fieldMappings: { Basic: { Front: "Front" } },
      isImportNewNotesEnabled: false,
      noteLifecycle: {
        101: syncedCleanRecord({
          deck: "",
          hash: "hash-101",
          mediaHash: "",
          mod: 1,
        }),
      },
      rootFolder: "Archive",
    });

    // when
    await resetPluginData(mockVault(), settings);

    // then
    expect(settings).toEqual(defaultSettings());
  });

  test("given a saved custom note pack when reset then the pack is gone", async () => {
    // given
    const vault = mockVault();
    const pack = customPack();
    await savePack(vault, pack);

    // when
    await resetPluginData(vault, createSettings());

    // then
    const loaded = await loadPack(vault, "My Model");
    expect(loaded).toBeUndefined();
  });

  test("given markdown notes in the vault when reset then no note file is touched", async () => {
    // given
    const noteContent = "# Anatomy\n\n```note-form\nfront: Heart\n```\n";
    const vault = mockVault({ "Notes/Anatomy.md": noteContent });

    // when
    await resetPluginData(
      vault,
      createSettings({
        noteLifecycle: {
          101: syncedCleanRecord({
            deck: "",
            hash: "hash-101",
            mediaHash: "",
            mod: 1,
          }),
        },
      }),
    );

    // then
    const files = vault.getMarkdownFiles().map((file) => file.path);
    expect(files).toEqual(["Notes/Anatomy.md"]);
    const content = await vault.read(vault.getMarkdownFiles()[0] as never);
    expect(content).toBe(noteContent);
  });

  test("given a vault with no saved packs when reset then the report counts zero packs", async () => {
    // when
    const report = await resetPluginData(mockVault(), createSettings());

    // then
    expect(report).toEqual({
      fieldMappings: 0,
      noteLifecycle: 0,
      packs: 0,
    });
  });

  test("given loaded plugin data when reset then the report counts what it cleared", async () => {
    // given
    const vault = mockVault();
    await savePack(vault, customPack());
    const settings = createSettings({
      fieldMappings: { Basic: { Front: "Front" } },
      noteLifecycle: {
        101: syncedCleanRecord({
          deck: "",
          hash: "hash-101",
          mediaHash: "",
          mod: 1,
        }),
        102: syncedCleanRecord({
          deck: "",
          hash: "hash-102",
          mediaHash: "",
          mod: 2,
        }),
      },
    });

    // when
    const report = await resetPluginData(vault, settings);

    // then
    expect(report).toEqual({
      fieldMappings: 1,
      noteLifecycle: 2,
      packs: 1,
    });
  });
});

describe("formatResetReport", () => {
  test("given a reset report when formatted then every cleared thing is named", () => {
    // given
    const report = {
      fieldMappings: 4,
      noteLifecycle: 12,
      packs: 5,
    };

    // when
    const message = formatResetReport(report);

    // then
    expect(message).toBe(
      t("dev.resetReport", {
        records: 12,
        snapshots: 3,
        mappings: 4,
        packs: 5,
      }),
    );
  });

  test("given a reset report when formatted then it says Anki and the notes are untouched", () => {
    // given
    const report = {
      fieldMappings: 0,
      noteLifecycle: 0,
      packs: 0,
    };

    // when
    const message = formatResetReport(report);

    // then
    expect(message).toContain("Anki");
    expect(message).toContain("untouched");
  });
});
