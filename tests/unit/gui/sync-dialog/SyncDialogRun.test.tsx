/**
 * @jest-environment jsdom
 *
 * Apply reports live progress, stops between notes, and guards closing while a
 * run is still writing.
 */
import "obsidian-test-mocks/jest-setup";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SyncApplyControl } from "src/services/commands/sync/apply-control";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { SyncReport } from "src/services/commands/sync/report";
import { SyncDialogHost } from "src/gui/sync-dialog/SyncDialogHost";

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

function applyResult(
  appliedCount: number,
  isStopped: boolean,
): SyncApplyResult {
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

interface DeferredApply {
  readonly apply: jest.Mock;
  readonly control: { current: SyncApplyControl | undefined };
  readonly finish: (result: SyncApplyResult) => void;
}

function importItem(
  noteId: number,
  front: string,
): SyncPlan["imports"][number] {
  return {
    deckName: "Languages",
    fields: { back: "A", front, tags: "math" },
    mediaNames: [],
    mod: 100,
    model: "Basic",
    noteId,
  };
}

const importPlan: SyncPlan = {
  ...emptyPlan,
  imports: [importItem(101, "Q"), importItem(102, "Q2")],
};

function deferredApply(): DeferredApply {
  let resolve: ((result: SyncApplyResult) => void) | undefined;
  const control: DeferredApply["control"] = { current: undefined };
  const apply = jest.fn(
    (_plan, _decisions, _confirmed, _control) =>
      new Promise<SyncApplyResult>((resolvePromise) => {
        control.current = _control;
        resolve = resolvePromise;
      }),
  );
  return {
    apply,
    control,
    finish: (result) => {
      if (resolve === undefined) {
        throw new Error("Apply has not been called");
      }
      resolve(result);
    },
  };
}

function actionsFor(apply: jest.Mock, plan: SyncPlan = emptyPlan) {
  return {
    apply,
    mappingModels: async () => [],
    plan: () => Promise.resolve(plan),
    saveMappings: async () => undefined,
  };
}

test("given Apply is writing when Stop is pressed then the run stops after the current note", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  render(
    <SyncDialogHost
      actions={actionsFor(deferred.apply, importPlan)}
      onClose={() => undefined}
    />,
  );
  await user.click(await screen.findByRole("button", { name: "Apply" }));
  const control = deferred.control.current;
  if (control === undefined) {
    throw new Error("Apply was not called");
  }

  // when
  await act(async () => {
    control.onProgress?.({
      applied: 1,
      current: "Q",
      kind: "import",
      total: 2,
    });
  });
  await user.click(screen.getByRole("button", { name: "Stop" }));
  deferred.finish(applyResult(1, true));

  // then
  expect(control.signal?.aborted).toBe(true);
  expect(
    await screen.findByText("Stopped after 1 of 2 changes."),
  ).toBeVisible();
});

test("given Stop is pressed when progress arrives then the button keeps saying Stopping", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  render(
    <SyncDialogHost
      actions={actionsFor(deferred.apply, importPlan)}
      onClose={() => undefined}
    />,
  );
  await user.click(await screen.findByRole("button", { name: "Apply" }));
  const control = deferred.control.current;
  if (control === undefined) {
    throw new Error("Apply was not called");
  }

  // when
  await user.click(screen.getByRole("button", { name: "Stop" }));
  await act(async () => {
    control.onProgress?.({
      applied: 1,
      current: "Bonjour",
      kind: "import",
      total: 2,
    });
  });

  // then
  const stopping = screen.getByRole("button", { name: "Stopping…" });
  expect(stopping).toBeVisible();
  expect(stopping).toBeDisabled();
  deferred.finish(applyResult(1, true));
});

test("given Close during writing when cancelled then the run continues, and when confirmed then it stops and closes", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  const onClose = jest.fn();
  render(
    <SyncDialogHost actions={actionsFor(deferred.apply)} onClose={onClose} />,
  );
  await user.click(await screen.findByRole("button", { name: "Apply" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.click(screen.getByRole("button", { name: "Keep running" }));
  const control = deferred.control.current;
  if (control === undefined) {
    throw new Error("Apply was not called");
  }

  // when
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.click(screen.getByRole("button", { name: "Stop and close" }));
  deferred.finish(applyResult(0, true));

  // then
  expect(control.signal?.aborted).toBe(true);
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

test("given Close is requested while writing when the run settles first then the result replaces the question", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  const onClose = jest.fn();
  render(
    <SyncDialogHost actions={actionsFor(deferred.apply)} onClose={onClose} />,
  );
  await user.click(await screen.findByRole("button", { name: "Apply" }));
  await user.click(screen.getByRole("button", { name: "Close" }));

  // when
  deferred.finish(applyResult(0, false));

  // then
  expect(await screen.findByText("Sync finished. 0 changes.")).toBeVisible();
  expect(screen.queryByText("Stop the run and close?")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
