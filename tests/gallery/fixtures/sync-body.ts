import type { SyncRows } from "src/gui/sync-dialog/components/SyncBody";
import type { SyncReport } from "src/services/commands/sync/report";

const longPath =
  "Projects/Research/Neuroscience/Lecture-notes-2019/fMRI-analysis-and-statistics/Connectivity-matrix-estimates-and-group-comparisons.md";

const conflictChip = {
  kind: "conflict" as const,
  label: "conflict",
  tooltip: "Both sides changed since the last sync",
};

export const syntheticReport: SyncReport = {
  decks: [
    {
      awaitingImport: 1,
      conflicts: 2,
      created: 1,
      deckName: "Languages::French",
      missing: 1,
      pushed: 1,
      skippedImport: 1,
      skippedUnmapped: 2,
      upToDate: 1,
    },
  ],
  deleted: 1,
  duplicated: 1,
  duplicates: [
    {
      noteId: 42,
      occurrences: 3,
      paths: ["Languages/French/Verbs.md", longPath, "Archive/Verbs.md"],
    },
  ],
  enrolled: 1,
  invalid: 1,
  invalidFiles: [{ blocks: 2, path: longPath }],
  outsideRoot: 1,
  purgedRecords: 0,
};

export const syntheticRows: SyncRows = {
  conflicts: [
    {
      choice: { value: "push" },
      chip: conflictChip,
      details: { rationale: "Both sides changed since the last sync." },
      id: "The capital of France",
      kind: "note",
      title: "The capital of France",
    },
    {
      choice: {},
      chip: conflictChip,
      details: {
        entries: [
          { label: "Anki changed", value: "2 days ago" },
          { label: "Vault changed", value: "yesterday" },
        ],
        rationale: "Both sides changed since the last sync.",
      },
      id: "Mitochondria",
      kind: "note",
      title: "Mitochondria",
    },
  ],
  outsideRoot: [
    {
      id: "Temp/Scratch.md",
      kind: "reference",
      label: "Temp/Scratch.md",
      references: ["Note 77"],
    },
  ],
  deletions: [
    {
      chip: {
        kind: "missing",
        label: "deleted",
        tooltip: "The file is deleted in the vault",
      },
      details: { rationale: "The note was deleted in Anki." },
      id: "Old vocabulary",
      kind: "note",
      title: "Old vocabulary",
    },
  ],
  needsMapping: [
    {
      count: 1,
      id: "Photosynthesis",
      kind: "group",
      rows: [
        {
          chip: {
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          },
          details: { rationale: "No field pack is mapped to this model." },
          id: "Photosynthesis",
          kind: "note",
          title: "Photosynthesis",
        },
      ],
      title: "Basic (and reversed card)",
    },
    {
      count: 1,
      id: "The capital of {{c1::France}} is {{c2::Paris}}.",
      kind: "group",
      rows: [
        {
          chip: {
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          },
          details: { rationale: "No field pack is mapped to this model." },
          id: "The capital of {{c1::France}} is {{c2::Paris}}.",
          kind: "note",
          title: "The capital of {{c1::France}} is {{c2::Paris}}.",
        },
      ],
      title: "Cloze",
    },
  ],
  missingMedia: [
    {
      chip: {
        kind: "missing",
        label: "missing",
        tooltip: "Files the note points at are not present",
      },
      details: {
        entries: [
          { label: "Missing in Anki", value: "diagram.png" },
          { label: "Missing in the vault", value: "pronunciation.mp3" },
        ],
        rationale: "Media linked from this note is not on both sides.",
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
      details: {
        rationale:
          "Skipped by the import setting: only new notes are imported.",
      },
      id: "Regular verbs",
      kind: "note",
      title: "Regular verbs",
    },
  ],
  newInVault: [
    {
      chip: {
        kind: "create",
        label: "new",
        tooltip: "The note has no Anki card yet",
      },
      details: { rationale: "The note exists in the vault only." },
      isExpandedByDefault: true,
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
      details: {
        back: "Paris",
        model: "Basic",
        rationale: "The note exists in Anki only.",
        tags: "geography",
      },
      id: "The capital of France",
      kind: "note",
      title: "The capital of France",
    },
  ],
  updatesPushed: [
    {
      chip: {
        kind: "overwrite",
        label: "updated",
        tooltip: "The note changed since the last sync",
      },
      details: {
        entries: [{ label: "Changed", value: "front, tags" }],
        rationale: "The note changed in the vault since the last sync.",
      },
      id: "Photosynthesis",
      kind: "note",
      title: "Photosynthesis",
    },
  ],
  enrolled: [
    {
      chip: {
        kind: "quiet",
        label: "enrolled",
        tooltip: "The note joins the ledger without a write",
      },
      details: { rationale: "The note joins the ledger without a write." },
      id: "Mitosis",
      kind: "note",
      title: "Mitosis",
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
