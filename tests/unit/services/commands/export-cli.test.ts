/**
 * @jest-environment jsdom
 *
 * The export CLI mirrors the wizard: paths and decks select blocks, a dry run
 * returns the predicted plan without touching Anki, the vault or settings and
 * a real run applies the plan and persists the ledger.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData, TFile } from "obsidian";
import { Anki } from "src/services/anki/anki";
import {
  createExportCliHandler,
  exportCliFlags,
} from "src/services/commands/export/cli";
import type { ExportReport } from "src/services/commands/export/contract";
import { formatExportReport } from "src/services/commands/export/report";
import { t } from "src/i18n";
import type { ISettings } from "src/conf/settings";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { ankiResponder } from "../../../helpers/anki-responder";
import { createSettings } from "../../../helpers/settings";
import { parseSuccess } from "../../../helpers/cli";
import { vaultWith } from "../../../helpers/vault-with";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import {
  basicAnkiNote,
  importStatusFixtures,
} from "../../../helpers/status-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();
const noteId = 1234567890;
const linkedId = 1234567891;
const folder = "Languages";

interface PlanEntry {
  deckName: string;
  file: string;
}

interface PlanOutput {
  creates: PlanEntry[];
  enrollments: { file: string; noteId: number }[];
  force: boolean;
  media: string[];
  pushes: { deckName: string; noteId: number }[];
  report: ExportReport;
  scope: { kind: string; value: string };
}

function noteBlock(front: string, id?: number): string {
  return `\`\`\`note-form\n${JSON.stringify({
    back: "A",
    front,
    ...(id === undefined ? {} : { id }),
    tags: "",
  })}\n\`\`\`\n`;
}

function withFolder(files: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    result[`${folder}/${path}`] = content;
  }
  return result;
}

function handlerWith(
  settings: ISettings = createSettings(),
  vault = vaultWith({}),
) {
  const save = jest.fn(async (): Promise<void> => undefined);
  const handler = createExportCliHandler({
    anki: new Anki(),
    save,
    settings,
    vault,
    yaml: obsidianYamlEngine,
  });
  return { handler, save, settings, vault };
}

function mutatingActions(): string[] {
  const actions = [
    ...responder.state.requests.map((request) => request.action),
    ...responder.multiActions().map((action) => action.action),
  ];
  return actions.filter((action) =>
    [
      "addNotes",
      "changeDeck",
      "createDeck",
      "createModel",
      "storeMediaFile",
      "updateNoteFields",
    ].includes(action),
  );
}

describe("exportCliFlags", () => {
  test("given the export command when its flags are described then offers deck or path with dry-run and force", () => {
    // given
    const expectedFlags = ["deck", "dry-run", "force", "format", "path"];

    // when
    const flags = exportCliFlags();

    // then
    expect(Object.keys(flags)).toEqual(expectedFlags);
    expect(flags["deck"]?.value).toBe("<name>");
    expect(flags["path"]?.value).toBe("<folder>");
    expect(flags["dry-run"]?.description).toBe(t("cli.export.dryRun"));
    expect(flags["force"]?.description).toBe(t("cli.export.force"));
  });
});

describe("createExportCliHandler", () => {
  test("given a folder path when run with json then creates the note and persists the ledger", async () => {
    // given
    responder.respondWith();
    const { handler, save, vault } = handlerWith(
      createSettings(),
      vaultWith({ [`${folder}/Q.md`]: noteBlock("Q") }),
    );
    const params: CliData = { format: "json", path: folder };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report).toMatchObject({ created: 1, skipped: 0 });
    const file = vault.getAbstractFileByPath(`${folder}/Q.md`) as TFile;
    expect(await vault.read(file)).toMatch(/id:\s*\d+/);
    expect(save).toHaveBeenCalledTimes(1);
    expect(mutatingActions()).toContain("addNotes");
  });

  test("given a deck name when run then exports only that deck and not its subdeck", async () => {
    // given
    responder.respondWith();
    const { handler } = handlerWith(
      createSettings(),
      vaultWith({
        [`${folder}/Anatomy/Q2.md`]: noteBlock("Q2"),
        [`${folder}/Q.md`]: noteBlock("Q"),
      }),
    );
    const params: CliData = { deck: folder, format: "json" };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report.created).toBe(1);
    const addNotes = responder.state.requests.find(
      (request) => request.action === "addNotes",
    );
    const payloads = addNotes?.params["notes"] as { deckName: string }[];
    expect(payloads.map((payload) => payload.deckName)).toEqual([folder]);
  });

  test("given a new, a vault-newer and a linked block when run with dry-run then predicts counts without writing", async () => {
    // given
    const fixture =
      await importStatusFixtures["synced.vaultNewer"].buildFixture(noteId);
    responder.respondWith({
      notes: [
        basicAnkiNote(noteId, fixture.ankiMod),
        basicAnkiNote(linkedId, fixture.ankiMod),
      ],
    });
    const settings = createSettings({ noteLifecycle: fixture.noteLifecycle });
    const { handler, save, vault } = handlerWith(
      settings,
      vaultWith({
        [`${folder}/Linked.md`]: noteBlock("Linked", linkedId),
        [`${folder}/New.md`]: noteBlock("New"),
        ...withFolder(fixture.files),
      }),
    );
    const settingsBefore = JSON.stringify(settings);
    const create = jest.spyOn(vault, "create");
    const modify = jest.spyOn(vault, "modify");
    const params: CliData = {
      "dry-run": "true",
      format: "json",
      path: `/${folder}/`,
    };

    // when
    const output = await handler(params);

    // then
    const plan = parseSuccess<PlanOutput>(output);
    expect(plan.scope).toEqual({ kind: "path", value: folder });
    expect(plan.creates).toEqual([
      { deckName: folder, file: `${folder}/New.md` },
    ]);
    expect(plan.enrollments).toEqual([
      { file: `${folder}/Linked.md`, noteId: linkedId },
    ]);
    expect(plan.pushes).toEqual([{ deckName: folder, noteId }]);
    expect(plan.report).toMatchObject({ created: 1, enrolled: 1, updated: 1 });
    expect(create).not.toHaveBeenCalled();
    expect(modify).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(mutatingActions()).toEqual([]);
    expect(JSON.parse(JSON.stringify(settings))).toEqual(
      JSON.parse(settingsBefore),
    );
  });

  test("given an out-of-scope note when run with force then pushes it and reports the forced export", async () => {
    // given
    const fixture =
      await importStatusFixtures["synced.ankiNewer"].buildFixture(noteId);
    responder.respondWith({ notes: [basicAnkiNote(noteId, fixture.ankiMod)] });
    const settings = createSettings({ noteLifecycle: fixture.noteLifecycle });
    const { handler, save } = handlerWith(
      settings,
      vaultWith(withFolder(fixture.files)),
    );
    const params: CliData = {
      force: "true",
      format: "json",
      path: folder,
    };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report).toMatchObject({ forced: 1, updated: 1 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(mutatingActions()).toContain("updateNoteFields");
  });

  test("given a folder when run with dry-run and no format then returns the text plan", async () => {
    // given
    responder.respondWith();
    const { handler } = handlerWith(
      createSettings(),
      vaultWith({ [`${folder}/Q.md`]: noteBlock("Q") }),
    );
    const params: CliData = { "dry-run": "true", path: folder };

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("cli.export.planTitle"));
    expect(output).toContain(
      t("cli.export.planScope", { scope: "path=Languages" }),
    );
  });

  test("given two files with the same id when run as JSON then the report carries the duplicate fields", async () => {
    // given
    responder.respondWith();
    const firstPath = `${folder}/A.md`;
    const secondPath = `${folder}/B.md`;
    const vault = vaultWith({
      [firstPath]: noteBlock("A", linkedId),
      [secondPath]: noteBlock("B", linkedId),
    });
    const { handler } = handlerWith(createSettings(), vault);
    const params: CliData = { format: "json", path: folder };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report.duplicated).toBe(1);
    expect(report.duplicates).toEqual([
      { noteId: linkedId, occurrences: 2, paths: [firstPath, secondPath] },
    ]);
  });

  test("given a file with two blocks when run as JSON then the report carries the invalid fields", async () => {
    // given
    responder.respondWith();
    const sharedPath = `${folder}/Shared.md`;
    const vault = vaultWith({
      [sharedPath]: `${noteBlock("A", linkedId)}${noteBlock("B", 999)}`,
    });
    const { handler } = handlerWith(createSettings(), vault);
    const params: CliData = { format: "json", path: folder };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report.invalid).toBe(1);
    expect(report.invalidFiles).toEqual([{ blocks: 2, path: sharedPath }]);
  });

  test("given a vault-only note when run as JSON then the report lists the exported note", async () => {
    // given
    responder.respondWith({ decks: { [folder]: [] } });
    const vault = vaultWith({
      [`${folder}/Q.md`]: noteBlock("Q"),
    });
    const { handler } = handlerWith(createSettings(), vault);
    const params: CliData = { format: "json", path: folder };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<ExportReport>(output);
    expect(report.exported).toEqual([
      { action: "created", file: `${folder}/Q.md`, noteId: 1_500_000 },
    ]);
  });

  test("given a real folder run without format then returns the text report", async () => {
    // given
    responder.respondWith();
    const { handler } = handlerWith(
      createSettings(),
      vaultWith({ [`${folder}/Q.md`]: noteBlock("Q") }),
    );
    const params: CliData = { path: folder };

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(
      formatExportReport({
        changedSincePreview: 0,
        created: 1,
        duplicated: 0,
        duplicates: [],
        invalid: 0,
        invalidFiles: [],
        enrolled: 0,
        exported: [],
        forced: 0,
        mediaFiles: 0,
        skipped: 0,
        skippedConflicts: 0,
        skippedDeleted: 0,
        skippedForSync: 0,
        skippedModelMismatch: 0,
        skippedUnmapped: 0,
        skippedUnreadable: 0,
        unchanged: 0,
        updated: 0,
      }),
    );
  });
});
