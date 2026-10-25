/**
 * @jest-environment jsdom
 *
 * The sync CLI exposes the same plan and report as the GUI command: dry runs
 * only read, real runs apply the plan, persist the ledger and render text or
 * JSON.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData } from "obsidian";
import { t, plural } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import { formatSyncReport, type SyncReport } from "src/services/commands/sync";
import {
  createSyncCliHandler,
  syncCliFlags,
} from "src/services/commands/sync/cli";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { errorText, parseSuccess } from "../../../helpers/cli";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  mutatingRequests,
  respondWithDecks,
  snapshotSettings,
} from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

describe("syncCliFlags", () => {
  test("given the sync command when its flags are described then offers format and dry-run", () => {
    // given
    const expectedFormatValue = "<text|json>";

    // when
    const flags = syncCliFlags();

    // then
    expect(flags["dry-run"]?.description).toBe(t("cli.sync.dryRun"));
    expect(flags["format"]?.description).toBe(t("cli.sync.format"));
    expect(flags["format"]?.value).toBe(expectedFormatValue);
  });
});

describe("createSyncCliHandler", () => {
  test("given an enrollment, a push and an import when run with json format then returns the applied report and saves", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-101.md": `${formBlock("Mine", "A", 101)}\n`,
      "Languages/Q-102.md": `${formBlock("Q", "A", 102)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      102: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({
      Languages: [
        basicAnkiNote(101, 100, "Q", "A", ["math"]),
        basicAnkiNote(102, 200, "Q2", "A", ["math"]),
      ],
    });
    const save = jest.fn(async () => {});
    const params: CliData = { format: "json" };
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save,
      settings,
      vault,
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<SyncReport>(output);
    expect(report).toMatchObject({ deleted: 0, enrolled: 1, purgedRecords: 0 });
    expect(report.decks).toHaveLength(1);
    expect(report.decks[0]).toMatchObject({ pushed: 1, refreshed: 1 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(mutatingRequests()).not.toEqual([]);
  });

  test("given an unchanged note when run without format then returns the text report and saves", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-101.md": `${formBlock("Q", "A", 101)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      101: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({
      Languages: [basicAnkiNote(101, 100, "Q", "A", ["math"])],
    });
    const expectedReport: SyncReport = {
      decks: [
        {
          deckName: "Languages",
          missing: 0,
          pushed: 0,
          refreshed: 0,
          skippedUnmapped: 0,
          upToDate: 1,
        },
      ],
      deleted: 0,
      duplicated: 0,
      duplicates: [],
      invalid: 0,
      invalidFiles: [],
      enrolled: 0,
      purgedRecords: 0,
    };
    const save = jest.fn(async () => {});
    const params: CliData = {};
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save,
      settings,
      vault,
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(formatSyncReport(expectedReport));
    expect(save).toHaveBeenCalledTimes(1);
  });

  test("given a fill, an import and an Anki deletion when run with dry-run then writes nothing and returns the plan", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-104.md": `${formBlock("Q", "A", 104)}\n`,
      "Languages/Q-105.md": `${formBlock("Q105", "A105", null)}\n`,
      "Languages/Q-106.md": `${formBlock("Old", "Old", 106)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      104: { back: "A", front: "Q", mod: 100 },
      105: { back: "A105", front: "Q105", mod: 100 },
      106: { back: "Old", front: "Old", mod: 100 },
    });
    respondWithDecks({
      Languages: [
        basicAnkiNote(105, 100, "Q105", "A105", ["math"]),
        basicAnkiNote(106, 200, "New", "New", ["math"]),
      ],
    });
    const settingsBefore = JSON.parse(JSON.stringify(settings));
    const modify = jest.spyOn(vault, "modify");
    const create = jest.spyOn(vault, "create");
    const remove = jest.spyOn(vault, "delete");
    const save = jest.fn(async () => {});
    const params: CliData = { "dry-run": "true", format: "json" };
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save,
      settings,
      vault,
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    const plan = parseSuccess<SyncPlan>(output);
    expect(plan.blockIdFills.map((fill) => fill.path)).toEqual([
      "Languages/Q-105.md",
    ]);
    expect(plan.deletions).toEqual([
      { noteId: 104, path: "Languages/Q-104.md" },
    ]);
    expect(
      plan.decks[0]?.importRequest?.notes.map((note) => note.noteId),
    ).toEqual([106]);
    const importRequest = plan.decks[0]?.importRequest;
    expect(importRequest?.vaultScan?.tracked).toEqual({
      "104": { occurrences: 1, paths: ["Languages/Q-104.md"] },
      "105": { occurrences: 1, paths: ["Languages/Q-105.md"] },
      "106": { occurrences: 1, paths: ["Languages/Q-106.md"] },
    });
    expect(plan.report).toMatchObject({ deleted: 1, purgedRecords: 1 });
    expect(modify).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(settings))).toEqual(settingsBefore);
    expect(mutatingRequests()).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });

  test("given a filled block when run with dry-run and no format then returns the text plan", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-105.md": `${formBlock("Q105", "A105", null)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
      105: { back: "A105", front: "Q105", mod: 100 },
    });
    respondWithDecks({
      Languages: [basicAnkiNote(105, 100, "Q105", "A105", ["math"])],
    });
    const save = jest.fn(async () => {});
    const params: CliData = { "dry-run": "true" };
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save,
      settings,
      vault,
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("sync.planTitle"));
    expect(output).toContain("Languages");
    expect(output).toContain(plural("sync.planFills", 1));
    expect(save).not.toHaveBeenCalled();
  });

  test("given an empty vault and no imported deck when run with json then returns an empty report", async () => {
    // given
    respondWithDecks({});
    const params: CliData = { format: "json" };
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save: jest.fn(async () => {}),
      settings: createSettings(),
      vault: vaultWith({}),
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    expect(parseSuccess<SyncReport>(output)).toMatchObject({
      decks: [],
      purgedRecords: 0,
    });
  });

  test("given an unknown format when run then returns invalid-format", async () => {
    // given
    const params: CliData = { format: "yaml" };
    const handler = createSyncCliHandler({
      anki: new Anki(),
      save: jest.fn(async () => {}),
      settings: createSettings(),
      vault: vaultWith({}),
      yaml: jsonEngine,
    });

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(
      errorText(
        t("cli.sync.invalidFormat", { format: "yaml" }),
        "invalid_format",
      ),
    );
  });
});
