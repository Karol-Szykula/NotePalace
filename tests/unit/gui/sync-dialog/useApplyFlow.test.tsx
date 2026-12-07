/**
 * @jest-environment jsdom
 *
 * Resetting the flow aborts a run that is still writing, so dropping the
 * controller never leaves the work unabortable.
 */
import "obsidian-test-mocks/jest-setup";
import { act, renderHook } from "@testing-library/react";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import { useApplyFlow } from "src/gui/sync-dialog/useApplyFlow";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncApplyControl } from "src/services/commands/sync/apply-control";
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

const plan: SyncPlan = {
  blockIdFills: [],
  blockedModels: [],
  conflicts: [],
  enrollments: [],
  exports: [],
  imports: [
    {
      deckName: "Languages",
      fields: { back: "Hello", front: "Bonjour", tags: "french" },
      mediaNames: [],
      mod: 100,
      model: "Basic",
      noteId: 101,
    },
  ],
  noteDeletions: [],
  pushes: [],
  report: emptyReport,
  untrackedMedia: [],
  vaultDeletions: [],
};

test("given a run is writing when the flow resets then the run is aborted", () => {
  // given
  let control: SyncApplyControl | undefined;
  const apply = jest.fn(
    (
      _plan: SyncPlan,
      _decisions: ConflictDecisions,
      _isDeletionConfirmed: boolean,
      nextControl: SyncApplyControl,
    ): Promise<SyncApplyResult> => {
      control = nextControl;
      return new Promise(() => undefined);
    },
  );
  const { result } = renderHook(() =>
    useApplyFlow(apply, plan, {}, 0, {
      onClose: () => undefined,
      retryPlan: () => undefined,
    }),
  );
  act(() => {
    result.current.start();
  });
  if (control === undefined) {
    throw new Error("Apply was not called");
  }

  // when
  act(() => {
    result.current.reset();
  });

  // then
  expect(control.signal?.aborted).toBe(true);
  expect(result.current.phase).toBeNull();
});
