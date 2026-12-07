/**
 * The status bar keeps one line per run: how many changes landed, where a stop
 * happened, or that the run had nothing to do.
 */
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import { syncResultText } from "src/services/commands/sync/status-text";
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

function result(appliedCount: number, isStopped = false): SyncApplyResult {
  return {
    applied: {
      enrollments: [],
      exports: [],
      imports: [],
      noteDeletions: [],
      pulls: [],
      pushes: [],
      vaultDeletions: [],
    },
    appliedCount,
    isStopped,
    report: emptyReport,
  };
}

test("given a finished run when summarised then the line counts its changes", () => {
  // given
  const finished = result(8);

  // when
  const text = syncResultText(finished, 8);

  // then
  expect(text).toBe("Sync finished. 8 changes.");
});

test("given one change when summarised then the line is singular", () => {
  // given
  const finished = result(1);

  // when
  const text = syncResultText(finished, 1);

  // then
  expect(text).toBe("Sync finished. 1 change.");
});

test("given a stopped run when summarised then the line names the stop and the total", () => {
  // given
  const stopped = result(3, true);

  // when
  const text = syncResultText(stopped, 8);

  // then
  expect(text).toBe("Stopped after 3 of 8 changes.");
});

test("given a run with nothing to do when summarised then the line says so", () => {
  // given
  const empty = result(0);

  // when
  const text = syncResultText(empty, 0);

  // then
  expect(text).toBe("No changes");
});
