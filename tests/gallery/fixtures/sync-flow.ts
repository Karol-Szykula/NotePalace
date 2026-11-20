import type { SyncRows } from "src/gui/sync-dialog/components/SyncBody";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import type { SyncReport } from "src/services/commands/sync/report";

const conflictChip = {
  kind: "conflict" as const,
  label: "conflict",
  tooltip: "Both sides changed since the last sync",
};

export const longConflictTitle =
  "What are the key components of a Disaster Recovery Plan and how do they work together in practice?";

export const report: SyncReport = {
  decks: [
    {
      awaitingImport: 0,
      conflicts: 2,
      created: 0,
      deckName: "Languages::French",
      missing: 0,
      pushed: 0,
      skippedImport: 0,
      skippedUnmapped: 1,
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
      details: { rationale: "Both sides changed since the last sync." },
      id: "The capital of France",
      kind: "note",
      title: "The capital of France",
    },
    {
      choice: {},
      chip: conflictChip,
      details: { rationale: "Both sides changed since the last sync." },
      id: "long-conflict",
      kind: "note",
      title: longConflictTitle,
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
      id: "basic",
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
  ],
};

export const models: readonly SyncMappingModel[] = [
  {
    count: 1,
    fields: ["Image", "Occlusion"],
    id: "image-occlusion",
    modelName: "Image occlusion",
    sampleValues: { Image: "diagram.png", Occlusion: "1" },
  },
  {
    count: 2,
    fields: ["Word", "Meaning"],
    id: "vocabulary",
    modelName: "Vocabulary notes",
    sampleValues: { Meaning: "a unit of language", Word: "word" },
  },
];
