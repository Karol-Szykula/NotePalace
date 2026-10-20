/**
 * @jest-environment jsdom
 *
 * The import CLI exposes the wizard's import: a dry run returns the plan
 * without writing, a real run writes the same paths and persists the same
 * lifecycle, snapshot and mapping state.
 */
import "obsidian-test-mocks/jest-setup";
import type {
  CliData,
  TFile as ObsidianTFile,
  Vault as ObsidianVault,
} from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import {
  createImportCliHandler,
  importCliFlags,
} from "src/services/commands/import/cli";
import type { ImportExecutionReport } from "src/services/commands/import/contract";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { setActiveDocument } from "../../../mocks/obsidian";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { jsonEngine } from "../../../helpers/json-engine";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
  setActiveDocument();
});

const deckName = "Languages";

function basicNote(noteId: number): AnkiNoteInfo {
  return {
    cards: [7000 + noteId],
    fields: {
      Back: { value: "<p>4</p>" },
      Front: { value: "<p>Question</p>" },
    },
    mod: 100,
    modelName: "Basic",
    noteId,
    tags: [],
  };
}

function respondWithDeck(notes: AnkiNoteInfo[], deckNames = [deckName]): void {
  AnkiConnectMock.setResponder((request) => {
    switch (request.action) {
      case "deckNames":
        return { result: deckNames, error: null };
      case "findNotes":
        return { result: notes.map((note) => note.noteId), error: null };
      case "notesInfo": {
        const params = request.params as { notes: number[] };
        return {
          result: notes.filter((note) => params.notes.includes(note.noteId)),
          error: null,
        };
      }
      case "cardsInfo": {
        const params = request.params as { cards: number[] };
        return {
          result: params.cards.map((cardId) => ({ cardId, deckName })),
          error: null,
        };
      }
      default:
        return { result: null, error: null };
    }
  });
}

function noteBlock(front: string, noteId: number): string {
  return `\`\`\`note-form\n${JSON.stringify({
    back: "4",
    front,
    id: noteId,
    tags: "",
  })}\n\`\`\`\n`;
}

function handlerWith(
  vault: ObsidianVault,
  save = jest.fn(async (): Promise<void> => undefined),
) {
  const settings = createSettings();
  const handler = createImportCliHandler({
    anki: new Anki(),
    save,
    settings,
    vault,
    yaml: jsonEngine,
  });
  return { handler, save, settings };
}

describe("importCliFlags", () => {
  test("given the import command when its flags are described then mirrors the wizard without a folder flag", () => {
    // given
    const expectedFlags = ["deck", "dry-run", "force", "format"];

    // when
    const flags = importCliFlags();

    // then
    expect(Object.keys(flags)).toEqual(expectedFlags);
    expect(flags["deck"]).toEqual({
      description: t("cli.import.deck"),
      required: true,
      value: "<name>",
    });
    expect(flags["dry-run"]?.description).toBe(t("cli.import.dryRun"));
    expect(flags["force"]?.description).toBe(t("cli.import.force"));
    expect(flags["format"]?.value).toBe("<text|json>");
    expect(flags["folder"]).toBeUndefined();
    expect(flags["targetFolder"]).toBeUndefined();
  });
});

describe("createImportCliHandler", () => {
  test("given a deck when run with json then imports every note and persists the wizard state", async () => {
    // given
    respondWithDeck([basicNote(101), basicNote(102)]);
    const vault = vaultWith({});
    const { handler, save, settings } = handlerWith(vault);
    const params: CliData = { deck: deckName, format: "json" };

    // when
    const output = await handler(params);

    // then
    const report = JSON.parse(output) as ImportExecutionReport;
    expect(report).toMatchObject({
      created: 2,
      forced: 0,
      overwritten: 0,
      skipped: 0,
    });
    expect(
      vault
        .getMarkdownFiles()
        .map((file) => file.path)
        .sort(),
    ).toEqual([`${deckName}/Question-101.md`, `${deckName}/Question-102.md`]);
    expect(settings.noteLifecycle[101]).toMatchObject({
      lastMod: 100,
      status: "synced.clean",
    });
    expect(settings.deckImportSnapshots[deckName]).toMatchObject({
      deckName,
    });
    expect(settings.fieldMappings).toEqual({
      Basic: { Back: "Back", Front: "Front" },
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  test("given importable and out-of-scope notes when run with dry-run then predicts counts without writing", async () => {
    // given
    respondWithDeck([basicNote(101), basicNote(102)]);
    const vault = vaultWith({
      [`${deckName}/Mine-101.md`]: noteBlock("Mine", 101),
      [`${deckName}/Mine-102.md`]: noteBlock("Mine", 102),
    });
    const { handler, save, settings } = handlerWith(vault);
    settings.noteLifecycle[101] = syncedCleanRecord(100, "stale", 1);
    const settingsBefore = JSON.stringify(settings);
    const create = jest.spyOn(vault, "create");
    const modify = jest.spyOn(vault, "modify");
    const params: CliData = {
      deck: deckName,
      "dry-run": "true",
      format: "json",
    };

    // when
    const output = await handler(params);

    // then
    const plan = JSON.parse(output) as {
      folders: { folder: string; noteIds: number[] }[];
      report: ImportExecutionReport;
      targetFolder: string;
    };
    expect(plan.targetFolder).toBe("");
    expect(plan.folders).toEqual([{ folder: deckName, noteIds: [102] }]);
    expect(plan.report).toMatchObject({
      created: 0,
      overwritten: 1,
      skippedNewerInVault: 1,
    });
    expect(create).not.toHaveBeenCalled();
    expect(modify).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(settings))).toEqual(
      JSON.parse(settingsBefore),
    );
  });

  test("given an out-of-scope note when run with force then overwrites it and reports the forced import", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const vault = vaultWith({
      [`${deckName}/Mine-101.md`]: noteBlock("Mine", 101),
    });
    const { handler, settings } = handlerWith(vault);
    settings.noteLifecycle[101] = syncedCleanRecord(100, "stale", 1);
    const params: CliData = { deck: deckName, force: "true", format: "json" };

    // when
    const output = await handler(params);

    // then
    const report = JSON.parse(output) as ImportExecutionReport;
    expect(report).toMatchObject({ forced: 1, overwritten: 1 });
    const written = vault.getAbstractFileByPath(`${deckName}/Question-101.md`);
    expect(written).toBeInstanceOf(Object);
    const file = written as ObsidianTFile;
    expect(await vault.read(file)).toContain("Question");
    expect(settings.noteLifecycle[101]?.lastMod).toBe(100);
  });

  test("given a deck when run without format then returns the text report", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const { handler } = handlerWith(vaultWith({}));
    const params: CliData = { deck: deckName };

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("report.created", { count: 1 }));
  });

  test("given a deck when run with dry-run and no format then returns the text plan", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const { handler } = handlerWith(vaultWith({}));
    const params: CliData = { deck: deckName, "dry-run": "true" };

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("cli.import.planTitle"));
    expect(output).toContain(
      t("cli.import.planSummary", {
        folders: "1 folder",
        notes: "1 note",
      }),
    );
  });

  test("given an unknown format when run then rejects", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const { handler } = handlerWith(vaultWith({}));
    const params: CliData = { deck: deckName, format: "yaml" };
    const run = handler(params);

    // when
    const rejected = expect(run).rejects.toThrow(
      t("cli.import.invalidFormat", { format: "yaml" }),
    );

    // then
    await rejected;
  });

  test("given no deck when run then rejects", async () => {
    // given
    respondWithDeck([basicNote(101)]);
    const { handler } = handlerWith(vaultWith({}));
    const params: CliData = {};
    const run = handler(params);

    // when
    const rejected = expect(run).rejects.toThrow(t("cli.import.deckMissing"));

    // then
    await rejected;
  });
});
