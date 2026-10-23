/**
 * Import and export account a resolved decision identically: the skip bucket,
 * the forced count and preview drift all come from the same inputs.
 */
import {
  accountDecision,
  EXPORT_SKIP_BUCKETS,
  IMPORT_SKIP_BUCKETS,
  type DecisionSkipReason,
} from "src/services/notes/decision-accounting";
import type { NoteLifecycleStatus } from "src/services/notes/lifecycle";

type BucketRow = [NoteLifecycleStatus, DecisionSkipReason | undefined];

const importBucketRows: BucketRow[] = [
  ["ankiOnly.neverImported", undefined],
  ["ankiOnly.fileDeleted", "deletedOnOtherSide"],
  ["synced.clean", undefined],
  ["synced.ankiNewer", undefined],
  ["synced.vaultNewer", "newerOnOtherSide"],
  ["synced.diverged", "newerOnOtherSide"],
  ["linked.unenrolled", undefined],
  ["vaultOnly.unexported", undefined],
  ["vaultOnly.unenrolled", undefined],
  ["vaultOnly.ankiDeleted", undefined],
  ["orphaned", undefined],
];

const exportBucketRows: BucketRow[] = [
  ["ankiOnly.neverImported", undefined],
  ["ankiOnly.fileDeleted", undefined],
  ["synced.clean", undefined],
  ["synced.ankiNewer", "newerOnOtherSide"],
  ["synced.vaultNewer", undefined],
  ["synced.diverged", "newerOnOtherSide"],
  ["linked.unenrolled", undefined],
  ["vaultOnly.unexported", undefined],
  ["vaultOnly.unenrolled", undefined],
  ["vaultOnly.ankiDeleted", "deletedOnOtherSide"],
  ["orphaned", "deletedOnOtherSide"],
];

const noteId = 7;

describe("accountDecision skip buckets", () => {
  test.each(importBucketRows)(
    "given %s when import accounts it then its skip bucket is %s",
    (status, reason) => {
      // when
      const account = accountDecision({
        command: "import",
        forcedNoteIds: [],
        id: noteId,
        previewStatus: undefined,
        skipBuckets: IMPORT_SKIP_BUCKETS,
        status,
      });

      // then
      expect(account.skip).toBe(reason);
    },
  );

  test.each(exportBucketRows)(
    "given %s when export accounts it then its skip bucket is %s",
    (status, reason) => {
      // when
      const account = accountDecision({
        command: "export",
        forcedNoteIds: [],
        id: noteId,
        previewStatus: undefined,
        skipBuckets: EXPORT_SKIP_BUCKETS,
        status,
      });

      // then
      expect(account.skip).toBe(reason);
    },
  );

  test("given an actionable status listed in the bucket table when accounted then it has no bucket", () => {
    // given
    const status = "synced.clean";
    const skipBuckets = { "synced.clean": "newerOnOtherSide" } as const;

    // when
    const account = accountDecision({
      command: "export",
      forcedNoteIds: [],
      id: noteId,
      previewStatus: undefined,
      skipBuckets,
      status,
    });

    // then
    expect(account.skip).toBeUndefined();
  });
});

describe("accountDecision preview drift", () => {
  test("given a preview from another status when accounted then it counts the change", () => {
    // given
    const status = "synced.clean";
    const previewStatus = "synced.ankiNewer";

    // when
    const account = accountDecision({
      command: "export",
      forcedNoteIds: [],
      id: noteId,
      previewStatus,
      skipBuckets: EXPORT_SKIP_BUCKETS,
      status,
    });

    // then
    expect(account.changedSincePreview).toBe(true);
  });

  test("given a preview matching the status when accounted then it counts no change", () => {
    // given
    const status = "synced.clean";
    const previewStatus = "synced.clean";

    // when
    const account = accountDecision({
      command: "export",
      forcedNoteIds: [],
      id: noteId,
      previewStatus,
      skipBuckets: EXPORT_SKIP_BUCKETS,
      status,
    });

    // then
    expect(account.changedSincePreview).toBe(false);
  });

  test("given no preview when accounted then it counts no change", () => {
    // given
    const status = "synced.clean";
    const previewStatus = undefined;

    // when
    const account = accountDecision({
      command: "export",
      forcedNoteIds: [],
      id: noteId,
      previewStatus,
      skipBuckets: EXPORT_SKIP_BUCKETS,
      status,
    });

    // then
    expect(account.changedSincePreview).toBe(false);
  });
});

describe("accountDecision force", () => {
  test("given a forced note outside its status when accounted then the forced act applies and the force counts", () => {
    // given
    const status = "synced.vaultNewer";
    const forcedNoteIds = [noteId];

    // when
    const account = accountDecision({
      command: "import",
      forcedNoteIds,
      id: noteId,
      previewStatus: undefined,
      skipBuckets: IMPORT_SKIP_BUCKETS,
      status,
    });

    // then
    expect(account.act).toBe("FORCE_PULL");
    expect(account.forced).toBe(true);
  });

  test("given a forced note already inside its status when accounted then the force does not count", () => {
    // given
    const status = "ankiOnly.neverImported";
    const forcedNoteIds = [noteId];

    // when
    const account = accountDecision({
      command: "import",
      forcedNoteIds,
      id: noteId,
      previewStatus: undefined,
      skipBuckets: IMPORT_SKIP_BUCKETS,
      status,
    });

    // then
    expect(account.act).toBe("IMPORT");
    expect(account.forced).toBe(false);
  });
});
