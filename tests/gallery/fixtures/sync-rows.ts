import type { SyncRows } from "src/gui/sync-dialog/components/SyncBody";
import type { SyncReport } from "src/services/commands/sync/report";

const longPath =
  "Projects/Research/Neuroscience/Lecture-notes-2019/fMRI-analysis-and-statistics/Connectivity-matrix-estimates-and-group-comparisons.md";

export const report: SyncReport = {
  decks: [
    {
      awaitingImport: 1,
      conflicts: 0,
      created: 1,
      deckName: "Languages::French",
      missing: 0,
      pushed: 0,
      skippedImport: 0,
      skippedUnmapped: 0,
      upToDate: 1,
    },
  ],
  deleted: 0,
  duplicated: 1,
  duplicates: [
    {
      noteId: 42,
      occurrences: 3,
      paths: ["Languages/French/Verbs.md", longPath, "Archive/Verbs.md"],
    },
  ],
  enrolled: 0,
  invalid: 1,
  invalidFiles: [{ blocks: 2, path: longPath }],
  outsideRoot: 0,
  purgedRecords: 0,
};

export const rows: SyncRows = {
  newInVault: [
    {
      chip: {
        kind: "create",
        label: "new",
        tooltip: "The note has no Anki card yet",
      },
      id: "What is 2 + 2?",
      kind: "note",
      title: "What is 2 + 2?",
    },
  ],
  newInAnki: [
    {
      chip: {
        kind: "create",
        label: "new",
        tooltip: "The note has no block in the vault yet",
      },
      id: "The capital of France",
      kind: "note",
      title: "The capital of France",
    },
  ],
  upToDate: [
    {
      chip: {
        kind: "quiet",
        label: "up to date",
        tooltip: "Both sides hold the same note",
      },
      id: "Osmosis",
      kind: "note",
      title: "Osmosis",
    },
  ],
};
