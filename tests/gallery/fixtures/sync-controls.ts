import type { SyncRows } from "src/gui/sync-dialog/components/SyncBody";
import type { SyncReport } from "src/services/commands/sync/report";

const conflictChip = {
  kind: "conflict" as const,
  label: "conflict",
  tooltip: "Both sides changed since the last sync",
};

export const report: SyncReport = {
  decks: [
    {
      awaitingImport: 0,
      conflicts: 2,
      created: 0,
      deckName: "Languages::French",
      missing: 1,
      pushed: 0,
      skippedImport: 1,
      skippedUnmapped: 2,
      upToDate: 0,
    },
  ],
  deleted: 1,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

export const rows: SyncRows = {
  conflicts: [
    {
      choice: { value: "push" },
      chip: conflictChip,
      id: "The capital of France",
      kind: "note",
      title: "The capital of France",
    },
    {
      choice: {},
      chip: conflictChip,
      id: "Mitochondria",
      kind: "note",
      title: "Mitochondria",
    },
  ],
  missingMedia: [
    {
      chip: {
        kind: "missing",
        label: "missing",
        tooltip: "Files the note points at are not present",
      },
      id: "The water cycle",
      kind: "note",
      title: "The water cycle",
    },
  ],
  skipped: [
    {
      chip: {
        kind: "skip",
        label: "skipped",
        tooltip: "Skipped by the import setting",
      },
      id: "Regular verbs",
      kind: "note",
      title: "Regular verbs",
    },
  ],
  deletions: [
    {
      chip: {
        kind: "missing",
        label: "deleted",
        tooltip: "The file is deleted in the vault",
      },
      id: "Old vocabulary",
      kind: "note",
      title: "Old vocabulary",
    },
  ],
  needsMapping: [
    {
      count: 1,
      id: "Basic (and reversed card)",
      kind: "group",
      rows: [
        {
          chip: {
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          },
          id: "Photosynthesis",
          kind: "note",
          title: "Photosynthesis",
        },
      ],
      title: "Basic (and reversed card)",
    },
    {
      count: 1,
      id: "Cloze",
      kind: "group",
      rows: [
        {
          chip: {
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          },
          id: "Osmosis",
          kind: "note",
          title: "Osmosis",
        },
      ],
      title: "Cloze",
    },
  ],
};
