import type { SyncReport } from "src/services/commands/sync/report";

export const maximalSyncReport: SyncReport = {
  decks: [
    {
      awaitingImport: 2,
      conflicts: 3,
      created: 4,
      deckName: "Languages::French",
      missing: 5,
      pushed: 6,
      skippedImport: 1,
      skippedUnmapped: 2,
      upToDate: 7,
    },
  ],
  deleted: 2,
  duplicated: 1,
  duplicates: [
    {
      noteId: 42,
      occurrences: 2,
      paths: ["Languages/French/Verbs.md", "Archive/French/Verbs.md"],
    },
  ],
  enrolled: 3,
  invalid: 1,
  invalidFiles: [{ blocks: 2, path: "Archive/Broken note.md" }],
  outsideRoot: 4,
  purgedRecords: 2,
};
