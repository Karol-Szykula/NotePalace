/**
 * @jest-environment jsdom
 *
 * Every close path the modal owns, including Escape and the backdrop, goes
 * through the host's guard, so a run that is writing asks before it stops.
 */
import "obsidian-test-mocks/jest-setup";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { App as ObsidianApp } from "obsidian";
import { App } from "obsidian-test-mocks/obsidian";
import { SyncDialogModal } from "src/gui/sync-dialog/SyncDialogModal";
import type { SyncDialogActions } from "src/gui/sync-dialog/SyncDialogHost";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  emptyDeckReport,
  type SyncReport,
} from "src/services/commands/sync/report";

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

function importPlan(): SyncPlan {
  return {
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
    report: {
      ...emptyReport,
      decks: [{ ...emptyDeckReport("Languages"), awaitingImport: 1 }],
    },
    untrackedMedia: [],
    vaultDeletions: [],
  };
}

function appliedResult(appliedCount: number): SyncApplyResult {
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
    isStopped: false,
    report: emptyReport,
  };
}

function actionsFor(apply: jest.Mock): SyncDialogActions {
  return {
    apply,
    mappingModels: async () => [],
    plan: async () => importPlan(),
    saveMappings: async () => undefined,
  };
}

const openModals: SyncDialogModal[] = [];

function createModal(
  actions: SyncDialogActions,
  onClosed: () => void,
): SyncDialogModal {
  const modal = new SyncDialogModal(
    App.createConfigured__({ files: {} }) as unknown as ObsidianApp,
    actions,
    { onClosed },
  );
  openModals.push(modal);
  document.body.append(modal.containerEl);
  return modal;
}

afterEach(() => {
  for (const modal of openModals.splice(0)) {
    modal.onClose();
    modal.containerEl.remove();
  }
});

function deferredApply(): {
  readonly finish: (result: SyncApplyResult) => void;
  readonly promise: Promise<SyncApplyResult>;
} {
  let finish: (result: SyncApplyResult) => void = () => undefined;
  const promise = new Promise<SyncApplyResult>((resolve) => {
    finish = resolve;
  });
  return { finish, promise };
}

async function openWritingModal(
  apply: jest.Mock,
  onClosed: () => void,
): Promise<SyncDialogModal> {
  const user = userEvent.setup();
  const modal = createModal(actionsFor(apply), onClosed);
  modal.onOpen();
  await user.click(await screen.findByRole("button", { name: "Apply" }));
  return modal;
}

test("given a run is writing when the modal closes then it asks before stopping", async () => {
  // given
  const deferred = deferredApply();
  const apply = jest.fn().mockReturnValue(deferred.promise);
  const onClosed = jest.fn();
  const modal = await openWritingModal(apply, onClosed);

  // when
  act(() => {
    modal.close();
  });

  // then
  expect(await screen.findByText("Stop the run and close?")).toBeVisible();
  expect(onClosed).not.toHaveBeenCalled();
  deferred.finish(appliedResult(0));
});

test("given the question is open when the reader keeps running then the dialog stays", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  const apply = jest.fn().mockReturnValue(deferred.promise);
  const onClosed = jest.fn();
  const modal = await openWritingModal(apply, onClosed);
  act(() => {
    modal.close();
  });
  await screen.findByText("Stop the run and close?");

  // when
  await user.click(screen.getByRole("button", { name: "Keep running" }));

  // then
  expect(screen.queryByText("Stop the run and close?")).not.toBeInTheDocument();
  expect(onClosed).not.toHaveBeenCalled();
  deferred.finish(appliedResult(0));
});

test("given the reader confirms when the run settles then the modal closes", async () => {
  // given
  const user = userEvent.setup();
  const deferred = deferredApply();
  const apply = jest.fn().mockReturnValue(deferred.promise);
  const onClosed = jest.fn();
  const modal = await openWritingModal(apply, onClosed);
  act(() => {
    modal.close();
  });
  await screen.findByText("Stop the run and close?");

  // when
  await user.click(screen.getByRole("button", { name: "Stop and close" }));
  deferred.finish(appliedResult(0));

  // then
  await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
});

test("given a finished run when the modal closes then it closes without asking", async () => {
  // given
  const deferred = deferredApply();
  const apply = jest.fn().mockReturnValue(deferred.promise);
  const onClosed = jest.fn();
  const modal = createModal(actionsFor(apply), onClosed);
  modal.onOpen();
  await screen.findByRole("button", { name: "Apply" });

  // when
  act(() => {
    modal.close();
  });

  // then
  await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
});
