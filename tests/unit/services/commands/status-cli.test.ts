/**
 * @jest-environment jsdom
 *
 * The status CLI is an offline view of the ledger: it counts stored lifecycle
 * statuses and tracked decks without touching Anki, the vault or settings.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliData } from "obsidian";
import type { DeckImportSnapshot } from "src/conf/settings";
import { t } from "src/i18n";
import {
  createStatusCliHandler,
  statusCliFlags,
} from "src/services/commands/status/cli";
import type { StatusReport } from "src/services/commands/status/report";
import { NOTE_LIFECYCLE_STATUSES } from "src/services/notes/lifecycle";
import {
  syncedCleanRecord,
  type NoteLifecycleRecord,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import { createSettings } from "../../../helpers/settings";
import { errorText, parseSuccess } from "../../../helpers/cli";

function record(status: NoteLifecycleStatus): NoteLifecycleRecord {
  return { ...syncedCleanRecord(100, "hash", 1), status };
}

function snapshot(deckName: string): DeckImportSnapshot {
  return { deckName, fieldMappings: {}, importedAt: 1 };
}

function settingsWithRecords() {
  return createSettings({
    deckImportSnapshots: {
      Languages: snapshot("Languages"),
      "Medicine::Anatomy": snapshot("Medicine::Anatomy"),
    },
    noteLifecycle: {
      101: record("synced.clean"),
      102: record("synced.clean"),
      103: record("synced.ankiNewer"),
    },
  });
}

describe("statusCliFlags", () => {
  test("given the status command when its flags are described then offers only format", () => {
    // given
    const expectedFlags = ["format"];

    // when
    const flags = statusCliFlags();

    // then
    expect(Object.keys(flags)).toEqual(expectedFlags);
    expect(flags["format"]?.value).toBe("<text|json>");
    expect(flags["format"]?.description).toBe(t("cli.status.format"));
  });
});

describe("createStatusCliHandler", () => {
  test("given ledger records when run with json then returns zero-filled counts and sorted decks", async () => {
    // given
    const settings = settingsWithRecords();
    const settingsBefore = JSON.stringify(settings);
    const handler = createStatusCliHandler({ settings });
    const params: CliData = { format: "json" };

    // when
    const output = await handler(params);

    // then
    const report = parseSuccess<StatusReport>(output);
    expect(Object.keys(report.counts)).toEqual([...NOTE_LIFECYCLE_STATUSES]);
    expect(report.counts["synced.clean"]).toBe(2);
    expect(report.counts["synced.ankiNewer"]).toBe(1);
    expect(report.counts["ankiOnly.neverImported"]).toBe(0);
    expect(report.decks).toEqual(["Languages", "Medicine::Anatomy"]);
    expect(JSON.parse(JSON.stringify(settings))).toEqual(
      JSON.parse(settingsBefore),
    );
  });

  test("given an unknown persisted status when run then ignores it instead of counting NaN", async () => {
    // given
    const legacy = {
      ...syncedCleanRecord(100, "hash", 1),
      status: "legacy.status" as NoteLifecycleStatus,
    };
    const settings = createSettings({
      noteLifecycle: { 101: record("synced.clean"), 102: legacy },
    });
    const handler = createStatusCliHandler({ settings });
    const params: CliData = { format: "json" };

    // when
    const output = await handler(params);
    const text = await handler({});

    // then
    const report = parseSuccess<StatusReport>(output);
    expect(report.counts["synced.clean"]).toBe(1);
    expect(report.counts).not.toHaveProperty("legacy.status");
    expect(
      Object.values(report.counts).reduce((total, count) => total + count, 0),
    ).toBe(1);
    expect(text).toContain(t("cli.status.trackedNotes", { count: 1 }));
    expect(text).not.toContain("NaN");
  });

  test("given ledger records when run without format then returns the text report", async () => {
    // given
    const handler = createStatusCliHandler({ settings: settingsWithRecords() });
    const params: CliData = {};

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("cli.status.trackedNotes", { count: 3 }));
    expect(output).toContain(
      t("cli.status.trackedDecks", { decks: "Languages, Medicine::Anatomy" }),
    );
    expect(output).toContain(
      t("cli.status.count", { count: 2, status: "synced.clean" }),
    );
    expect(output).toContain(
      t("cli.status.count", { count: 1, status: "synced.ankiNewer" }),
    );
    expect(output).toContain(
      t("cli.status.count", { count: 0, status: "ankiOnly.neverImported" }),
    );
  });

  test("given no tracked notes when run then reports zero notes and no decks", async () => {
    // given
    const handler = createStatusCliHandler({ settings: createSettings() });
    const params: CliData = {};

    // when
    const output = await handler(params);

    // then
    expect(output).toContain(t("cli.status.trackedNotes", { count: 0 }));
    expect(output).toContain(t("cli.status.noDecks"));
  });

  test("given an unknown format when run then returns an invalid-format error", async () => {
    // given
    const handler = createStatusCliHandler({ settings: createSettings() });
    const params: CliData = { format: "yaml" };

    // when
    const output = await handler(params);

    // then
    expect(output).toBe(
      errorText(
        t("cli.status.invalidFormat", { format: "yaml" }),
        "invalid_format",
      ),
    );
  });
});
