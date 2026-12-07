/**
 * @jest-environment jsdom
 *
 * Export rows name the new Anki note and keep their identity by file path,
 * including an export blocked for a missing pack.
 */
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { ankiFieldNames } from "src/conf/constants";
import { rowsForPlan } from "src/gui/sync-dialog/rows";
import type { ExportDraft } from "src/services/commands/push";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";

const emptyReport: SyncReport = {
  decks: [],
  deleted: 0,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

const emptyPlan: SyncPlan = {
  blockIdFills: [],
  blockedModels: [],
  conflicts: [],
  enrollments: [],
  exports: [],
  imports: [],
  noteDeletions: [],
  pushes: [],
  report: emptyReport,
  untrackedMedia: [],
  vaultDeletions: [],
};

function exportWith(front: string, file: string): ExportDraft {
  const note = new CustomMappedNote({
    deckName: "manual::export",
    fields: { [ankiFieldNames.front]: front },
    modelName: "Basic",
    reversed: false,
  });
  return {
    file,
    front,
    hash: "hash",
    mediaHash: "",
    note,
  };
}

test("given an export when the rows are built then the note lists under new in Anki with a create chip", () => {
  // given
  const path = "manual/export/Q.md";
  const plan: SyncPlan = { ...emptyPlan, exports: [exportWith("Q", path)] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.newInAnki).toEqual([
    {
      chip: {
        kind: "create",
        label: "New",
        tooltip: "The note is only in the vault; the sync creates it in Anki.",
      },
      id: `export-${path}`,
      kind: "note",
      title: "Q",
    },
  ]);
});

test("given a blocked export when the rows are built then the group row carries the file path as its id", () => {
  // given
  const path = "manual/Q.md";
  const plan: SyncPlan = {
    ...emptyPlan,
    blockedModels: [
      {
        count: 1,
        modelName: "Exotic",
        notes: [{ file: path, front: "Q" }],
      },
    ],
  };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.needsMapping).toEqual([
    {
      count: 1,
      id: "Exotic",
      kind: "group",
      rows: [
        {
          chip: {
            kind: "skip",
            label: "No pack",
            tooltip: "No field pack is mapped to this model.",
          },
          id: `export-${path}`,
          kind: "note",
          title: "Q",
        },
      ],
      title: "Exotic",
    },
  ]);
});
