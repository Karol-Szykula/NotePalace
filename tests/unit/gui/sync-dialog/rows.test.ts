/**
 * rowsForPlan turns the plan's per-note lists into review rows: a section
 * the report counts and the plan carries lists its notes, and count-only
 * categories stay absent.
 */
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { ankiFieldNames } from "src/conf/constants";
import { rowsForPlan } from "src/gui/sync-dialog/rows";
import type { PushedNote } from "src/services/commands/push";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedVaultDeletion } from "src/services/commands/sync/deletions";
import type { PlannedImport } from "src/services/commands/sync/import";
import {
  emptyDeckReport,
  type SyncReport,
} from "src/services/commands/sync/report";
import type {
  PlannedConflict,
  PlannedEnrollment,
} from "src/services/commands/sync/scan";
import { syncedCleanRecord } from "src/services/notes/lifecycle";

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

function conflictWith(noteId: number, front: string): PlannedConflict {
  return {
    block: {
      back: "A",
      extra: {},
      front,
      id: noteId,
      model: "Basic",
      tags: "math",
    },
    deckName: "Languages",
    file: `Languages/${front}-${String(noteId)}.md`,
    note: {
      fields: {
        Back: { value: "A" },
        Front: { value: front },
      },
      modelName: "Basic",
      noteId,
      tags: ["math"],
    },
    status: "synced.diverged",
  };
}

const plannedImport: PlannedImport = {
  deckName: "Languages",
  fields: { back: "4", front: "The capital of France", tags: "geo" },
  mediaNames: [],
  mod: 200,
  model: "Basic",
  noteId: 202,
};

const enrollment: PlannedEnrollment = {
  front: "Osmosis",
  noteId: 303,
  path: "Languages/Osmosis.md",
  record: syncedCleanRecord({
    deck: "Languages",
    hash: "hash",
    mediaHash: "",
    mod: 100,
  }),
};

const vaultDeletion: PlannedVaultDeletion = {
  noteId: 404,
  path: "Languages/Gone.md",
};

const recordForget: PlannedVaultDeletion = {
  noteId: 405,
  path: null,
};

function pushedNoteWith(front: string, noteId: number): PushedNote {
  const note = new CustomMappedNote({
    modelName: "Basic",
    deckName: "Languages",
    fields: { [ankiFieldNames.front]: front },
    noteId,
    reversed: false,
  });
  const source: AnkiNoteInfo = { fields: {}, noteId, tags: [] };
  return {
    file: `Languages/${front}.md`,
    hash: "hash",
    mediaHash: "",
    note,
    source,
  };
}

test("given an import when the rows are built then the note lists under new in vault with a create chip", () => {
  // given
  const plan: SyncPlan = { ...emptyPlan, imports: [plannedImport] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.newInVault).toEqual([
    {
      chip: {
        kind: "create",
        label: "New",
        tooltip: "The note is only in Anki; the sync writes it to the vault.",
      },
      id: "note-202",
      kind: "note",
      title: "The capital of France",
    },
  ]);
});

test("given a push when the rows are built then the note lists under updates pushed with an overwrite chip", () => {
  // given
  const pushed = pushedNoteWith("What is 2 + 2?", 101);
  const plan: SyncPlan = { ...emptyPlan, pushes: [pushed] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.updatesPushed).toEqual([
    {
      chip: {
        kind: "overwrite",
        label: "Update",
        tooltip: "The vault side changed; the update goes to Anki.",
      },
      id: "note-101",
      kind: "note",
      title: "What is 2 + 2?",
    },
  ]);
});

test("given a conflict when the rows are built then the note lists with its details", () => {
  // given
  const conflict: PlannedConflict = {
    block: {
      back: "A",
      extra: {},
      front: "Mine",
      id: 101,
      model: "Basic",
      tags: "math",
    },
    deckName: "Languages",
    file: "Languages/Q-101.md",
    note: {
      fields: {
        Back: { value: "<p>A2</p>" },
        Front: { value: "<p>Q2</p>" },
      },
      modelName: "Basic",
      noteId: 101,
      tags: ["math"],
    },
    status: "synced.diverged",
  };
  const plan: SyncPlan = { ...emptyPlan, conflicts: [conflict] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.conflicts).toEqual([
    {
      chip: {
        kind: "conflict",
        label: "Conflict",
        tooltip: "Both sides changed since the last sync.",
      },
      details: {
        back: "A",
        model: "Basic",
        path: "Languages/Q-101.md",
        rationale: "Edited in both: a sync asks which side wins.",
        tags: "math",
      },
      id: "note-101",
      kind: "note",
      noteId: 101,
      choice: { value: undefined },
      title: "Mine",
    },
  ]);
});

test("given conflict decisions when the rows are built then only the chosen note carries a value", () => {
  // given
  const plan: SyncPlan = {
    ...emptyPlan,
    conflicts: [conflictWith(101, "Mine"), conflictWith(102, "Yours")],
  };

  // when
  const rows = rowsForPlan(plan, { 101: "push" });

  // then
  const choices = (rows.conflicts ?? []).map((row) =>
    row.kind === "note" ? row.choice : undefined,
  );
  expect(choices).toEqual([{ value: "push" }, { value: undefined }]);
});

test("given an enrollment when the rows are built then the note lists under enrolled with a quiet chip", () => {
  // given
  const plan: SyncPlan = { ...emptyPlan, enrollments: [enrollment] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.enrolled).toEqual([
    {
      chip: {
        kind: "quiet",
        label: "Enrolled",
        tooltip: "Both sides agree; the note joins the ledger without a write.",
      },
      id: "note-303",
      kind: "note",
      title: "Osmosis",
    },
  ]);
});

test("given a vault file deletion when the rows are built then the file lists under deletions with a vault deletion chip", () => {
  // given
  const plan: SyncPlan = { ...emptyPlan, vaultDeletions: [vaultDeletion] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.deletions).toEqual([
    {
      chip: {
        kind: "missing",
        label: "Delete",
        tooltip: "The Anki note is gone; the vault file will be deleted.",
      },
      id: "note-404",
      kind: "note",
      title: "Languages/Gone.md",
    },
  ]);
});

test("given a record-only vault deletion when the rows are built then it stays out of the rows", () => {
  // given
  const plan: SyncPlan = {
    ...emptyPlan,
    vaultDeletions: [vaultDeletion, recordForget],
  };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.deletions?.map((row) => row.id)).toEqual(["note-404"]);
});

test("given an Anki note deletion when the rows are built then the note lists under deletions with a note deletion chip", () => {
  // given
  const noteDeletion = { front: "Gone in Anki", noteId: 406 };
  const plan: SyncPlan = { ...emptyPlan, noteDeletions: [noteDeletion] };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.deletions).toEqual([
    {
      chip: {
        kind: "missing",
        label: "Delete",
        tooltip: "The vault file is gone; the Anki note will be deleted.",
      },
      id: "note-406",
      kind: "note",
      title: "Gone in Anki",
    },
  ]);
});

test("given a note that enrolls and pushes when the rows are built then it lists in both sections", () => {
  // given
  const pushed = pushedNoteWith("Osmosis", 303);
  const plan: SyncPlan = {
    ...emptyPlan,
    enrollments: [enrollment],
    pushes: [pushed],
  };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows.enrolled?.map((row) => row.id)).toEqual(["note-303"]);
  expect(rows.updatesPushed?.map((row) => row.id)).toEqual(["note-303"]);
});

test("given a push without the front field when the rows are built then the title falls back to the file path", () => {
  // given
  const noteId = 606;
  const file = "Languages/Q-606.md";
  const note = new CustomMappedNote({
    modelName: "Basic",
    deckName: "Languages",
    fields: {},
    noteId,
    reversed: false,
  });
  const pushed: PushedNote = {
    file,
    hash: "hash",
    mediaHash: "",
    note,
    source: { fields: {}, noteId, tags: [] },
  };
  const plan: SyncPlan = { ...emptyPlan, pushes: [pushed] };

  // when
  const rows = rowsForPlan(plan);

  // then
  const row = rows.updatesPushed?.[0];
  expect(row).toEqual(expect.objectContaining({ id: "note-606", title: file }));
});

test("given a plan that only counts when the rows are built then no rows are returned", () => {
  // given
  const deckReport = {
    ...emptyDeckReport("Languages"),
    awaitingImport: 1,
    upToDate: 2,
  };
  const plan: SyncPlan = {
    ...emptyPlan,
    report: { ...emptyReport, decks: [deckReport] },
  };

  // when
  const rows = rowsForPlan(plan);

  // then
  expect(rows).toEqual({});
});

test("given a blocked model with notes when the rows are built then one group lists its notes with the no-pack chip", () => {
  // given
  const plan: SyncPlan = {
    ...emptyPlan,
    blockedModels: [
      {
        count: 1,
        modelName: "Exotic",
        notes: [{ front: "Photosynthesis", noteId: 808 }],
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
          id: "note-808",
          kind: "note",
          title: "Photosynthesis",
        },
      ],
      title: "Exotic",
    },
  ]);
});
