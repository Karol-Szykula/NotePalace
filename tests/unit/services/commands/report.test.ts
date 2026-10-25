/**
 * Report assembly and both command reports keep one wording, order and
 * punctuation; these tests pin the user-visible text.
 */
import { t } from "src/i18n";
import type { ExportReport } from "src/services/commands/export/contract";
import { formatExportReport } from "src/services/commands/export/report";
import type { ImportExecutionReport } from "src/services/commands/import/contract";
import { formatImportReport } from "src/services/commands/import/report";
import { countPart, reportText } from "src/services/commands/report";

describe("countPart", () => {
  test("given no count when a part is optional then it is omitted", () => {
    // given
    const count = 0;
    const key = "report.forced" as const;

    // when
    const part = countPart(count, key);

    // then
    expect(part).toBeUndefined();
  });

  test("given a count when a part is optional then it reads in the report language", () => {
    // given
    const count = 2;
    const key = "report.forced" as const;

    // when
    const part = countPart(count, key);

    // then
    expect(part).toBe(t(key, { count }));
  });
});

describe("reportText", () => {
  test("given base and optional parts when joined then empty optional parts are dropped", () => {
    // given
    const base = ["Created: 1", "updated: 0"];
    const optional = [undefined, "forced: 2"];

    // when
    const text = reportText(base, optional);

    // then
    expect(text).toBe("Created: 1, updated: 0, forced: 2.");
  });

  test("given a cancelled run when joined then the suffix follows the last part", () => {
    // given
    const base = ["Created: 1"];
    const optional = [undefined];
    const suffix = " (cancelled)";

    // when
    const text = reportText(base, optional, suffix);

    // then
    expect(text).toBe("Created: 1 (cancelled).");
  });
});

describe("formatImportReport", () => {
  test("given every counter when formatted then the order and wording stay fixed", () => {
    // given
    const report: ImportExecutionReport = {
      cancelled: false,
      changedSincePreview: 3,
      created: 1,
      duplicated: 1,
      duplicates: [
        {
          noteId: 101,
          occurrences: 2,
          paths: ["Languages/A.md", "Languages/B.md"],
        },
      ],
      invalid: 1,
      invalidFiles: [{ blocks: 3, path: "Languages/Shared.md" }],
      folders: 2,
      forced: 4,
      mediaFiles: 5,
      mediaNotImported: 6,
      overwritten: 7,
      skipped: 8,
      skippedLeftToSync: 9,
      skippedNewerInVault: 10,
      skippedUnmapped: 11,
      syncedHashes: {},
      syncedNotes: {},
      vanishedFromDeck: 12,
    };
    const expected = [
      t("report.created", { count: 1 }),
      t("report.overwritten", { count: 7 }),
      t("report.skipped", { count: 8 }),
      t("report.mediaFiles", { count: 5 }),
      t("report.skippedUnmapped", { count: 11 }),
      t("report.mediaNotImported", { count: 6 }),
      t("report.changedSincePreview", { count: 3 }),
      t("report.vanishedFromDeck", { count: 12 }),
      t("report.folders", { count: 2 }),
      t("report.forced", { count: 4 }),
      t("report.skippedNewerInVault", { count: 10 }),
      t("report.skippedLeftToSync", { count: 9 }),
      t("report.duplicated", {
        count: 1,
        details: t("report.duplicateDetail", {
          id: 101,
          paths: "Languages/A.md, Languages/B.md",
        }),
      }),
      t("report.invalidFiles", {
        count: 1,
        details: t("report.invalidFileDetail", {
          blocks: 3,
          path: "Languages/Shared.md",
        }),
      }),
    ].join(", ");

    // when
    const text = formatImportReport(report);

    // then
    expect(text).toBe(`${expected}.`);
  });

  test("given a cancelled run without optional counters when formatted then the suffix stays attached", () => {
    // given
    const report: ImportExecutionReport = {
      cancelled: true,
      changedSincePreview: 0,
      created: 0,
      duplicated: 0,
      duplicates: [],
      invalid: 0,
      invalidFiles: [],
      folders: 1,
      forced: 0,
      mediaFiles: 0,
      mediaNotImported: 0,
      overwritten: 0,
      skipped: 0,
      skippedLeftToSync: 0,
      skippedNewerInVault: 0,
      skippedUnmapped: 0,
      syncedHashes: {},
      syncedNotes: {},
      vanishedFromDeck: 0,
    };
    const expected = [
      t("report.created", { count: 0 }),
      t("report.overwritten", { count: 0 }),
      t("report.skipped", { count: 0 }),
      t("report.mediaFiles", { count: 0 }),
    ].join(", ");

    // when
    const text = formatImportReport(report);

    // then
    expect(text).toBe(`${expected}${t("report.cancelled")}.`);
  });
});

describe("formatExportReport", () => {
  test("given every counter when formatted then the order and wording stay fixed", () => {
    // given
    const report: ExportReport = {
      changedSincePreview: 3,
      created: 1,
      duplicated: 1,
      duplicates: [
        {
          noteId: 101,
          occurrences: 2,
          paths: ["Languages/A.md", "Languages/B.md"],
        },
      ],
      invalid: 1,
      invalidFiles: [{ blocks: 2, path: "Languages/Shared.md" }],
      enrolled: 2,
      exported: [],
      forced: 4,
      mediaFiles: 5,
      skipped: 6,
      skippedConflicts: 7,
      skippedDeleted: 8,
      skippedForSync: 9,
      skippedModelMismatch: 10,
      skippedUnmapped: 11,
      skippedUnreadable: 12,
      unchanged: 13,
      updated: 14,
    };
    const expected = [
      t("report.created", { count: 1 }),
      t("report.updated", { count: 14 }),
      t("report.skipped", { count: 6 }),
      t("report.mediaFiles", { count: 5 }),
      t("report.unchanged", { count: 13 }),
      t("report.skippedUnmapped", { count: 11 }),
      t("report.changedSincePreview", { count: 3 }),
      t("report.leftToSync", { count: 9 }),
      t("report.skippedDeleted", { count: 8 }),
      t("report.forced", { count: 4 }),
      t("report.duplicated", {
        count: 1,
        details: t("report.duplicateDetail", {
          id: 101,
          paths: "Languages/A.md, Languages/B.md",
        }),
      }),
      t("report.invalidFiles", {
        count: 1,
        details: t("report.invalidFileDetail", {
          blocks: 2,
          path: "Languages/Shared.md",
        }),
      }),
    ].join(", ");

    // when
    const text = formatExportReport(report);

    // then
    expect(text).toBe(`${expected}.`);
  });
});
