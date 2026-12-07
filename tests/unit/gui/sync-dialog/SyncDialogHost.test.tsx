/**
 * @jest-environment jsdom
 *
 * The dialog host starts one plan, keeps the screen on scanning until it
 * settles, and turns the result into review, empty or failed.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { ankiFieldNames } from "src/conf/constants";
import { SyncDialogHost } from "src/gui/sync-dialog/SyncDialogHost";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedConflict } from "src/services/commands/sync/scan";
import { emptyDeckReport } from "src/services/commands/sync/report";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import type { SyncReport } from "src/services/commands/sync/report";
import { logger } from "src/services/logger";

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

function appliedResult(
  report: SyncReport,
  appliedCount: number,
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
    isStopped: false,
    report,
  };
}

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

const reportWithConflicts: SyncReport = {
  ...emptyReport,
  decks: [
    {
      awaitingImport: 0,
      conflicts: 2,
      created: 0,
      deckName: "Default",
      exported: 0,
      missing: 0,
      pushed: 0,
      skippedImport: 0,
      skippedUnmapped: 0,
      upToDate: 0,
    },
  ],
};

const planWithConflicts: SyncPlan = {
  ...emptyPlan,
  report: reportWithConflicts,
};

function conflictWith(noteId: number, front: string): PlannedConflict {
  return {
    block: {
      back: "A",
      extra: {},
      front,
      id: noteId,
      model: "Basic",
      tags: "math",
    },
    deckName: "Languages",
    file: `Languages/${front}-${String(noteId)}.md`,
    note: {
      fields: {
        Back: { value: "A" },
        Front: { value: front },
      },
      modelName: "Basic",
      noteId,
      tags: ["math"],
    },
    status: "synced.diverged",
  };
}

const blockedModel = {
  count: 2,
  modelName: "Exotic",
  notes: [
    { front: "Q", noteId: 901 },
    { front: "R", noteId: 902 },
  ],
};

const completeModel: SyncMappingModel = {
  count: 1,
  fields: ["Front", "Back"],
  id: "Fancy",
  modelName: "Fancy",
  sampleValues: { Back: "a", Front: "q" },
};

const completePlan: SyncPlan = {
  ...emptyPlan,
  blockedModels: [
    { count: 1, modelName: "Fancy", notes: [{ front: "Q", noteId: 903 }] },
  ],
  report: {
    ...emptyReport,
    decks: [{ ...emptyDeckReport("Languages"), skippedUnmapped: 1 }],
  },
};

const blockedPlan: SyncPlan = {
  ...emptyPlan,
  blockedModels: [blockedModel],
  report: {
    ...emptyReport,
    decks: [{ ...emptyDeckReport("Languages"), skippedUnmapped: 2 }],
  },
};

const exoticModel: SyncMappingModel = {
  count: 2,
  fields: ["Alpha", "Beta"],
  id: "Exotic",
  modelName: "Exotic",
  sampleValues: { Alpha: "a1", Beta: "b1" },
};

const onClose = (): void => undefined;

interface Deferred<T> {
  readonly promise: Promise<T>;
  reject: (reason?: unknown) => void;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe("SyncDialogHost", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("given a plan that settles when the host mounts then scanning comes first and the review follows", async () => {
    // given
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);

    // then
    expect(screen.getByText("Scanning… 0 notes")).toBeVisible();
    pending.resolve(planWithConflicts);
    expect(await screen.findByText("2 conflicts")).toBeVisible();
  });

  test("given a plan carrying a conflict when the review settles then it lists the conflict row", async () => {
    // given
    const user = userEvent.setup();
    const conflict: PlannedConflict = {
      block: {
        back: "A",
        extra: {},
        front: "Mine",
        id: 101,
        model: "Basic",
        tags: "math",
      },
      deckName: "Languages",
      file: "Languages/Q-101.md",
      note: {
        fields: {
          Back: { value: "<p>A2</p>" },
          Front: { value: "<p>Q2</p>" },
        },
        modelName: "Basic",
        noteId: 101,
        tags: ["math"],
      },
      status: "synced.diverged",
    };
    const deckReport = { ...emptyDeckReport("Languages"), conflicts: 1 };
    const plan: SyncPlan = {
      ...emptyPlan,
      conflicts: [conflict],
      report: { ...emptyReport, decks: [deckReport] },
    };
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    pending.resolve(plan);

    // then
    expect(await screen.findByText("Mine")).toBeVisible();
    await user.click(screen.getByText("Mine"));
    expect(screen.getByText("A")).toBeVisible();
    expect(
      screen.getByText("Edited in both: a sync asks which side wins."),
    ).toBeVisible();
  });

  test("given two conflicts when the reader picks Push on one then only that row keeps the choice", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      conflicts: [conflictWith(101, "Mine"), conflictWith(102, "Yours")],
      report: {
        ...emptyReport,
        decks: [{ ...emptyDeckReport("Languages"), conflicts: 2 }],
      },
    };
    const actions = {
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const mine = (await screen.findByText("Mine")).closest<HTMLElement>(
      ".notepalace-sync-dialog__row",
    );
    const yours = (await screen.findByText("Yours")).closest<HTMLElement>(
      ".notepalace-sync-dialog__row",
    );
    if (mine === null || yours === null) {
      throw new Error("the conflict rows did not render");
    }
    await user.click(within(mine).getByRole("radio", { name: "Push" }));

    // then
    expect(within(mine).getByRole("radio", { name: "Push" })).toBeChecked();
    expect(
      within(yours).getByRole("radio", { name: "Push" }),
    ).not.toBeChecked();
  });

  test("given a conflict with no decision when the review settles then Apply waits for the choice", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      conflicts: [conflictWith(101, "Mine")],
      report: {
        ...emptyReport,
        decks: [{ ...emptyDeckReport("Languages"), conflicts: 1 }],
      },
    };
    const apply = jest.fn().mockResolvedValue(appliedResult(plan.report, 1));
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const applyButton = await screen.findByRole("button", { name: "Apply" });

    // then
    expect(applyButton).toBeDisabled();
    expect(screen.getByText("1 decision left")).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Push" }));
    expect(applyButton).toBeEnabled();
    await user.click(applyButton);
    expect(apply).toHaveBeenCalledWith(
      plan,
      { 101: "push" },
      true,
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(await screen.findByText("Sync finished. 1 change.")).toBeVisible();
  });

  test("given planned deletions when the review settles then Apply waits for the confirmation", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      report: { ...emptyReport, deleted: 1, purgedRecords: 1 },
      vaultDeletions: [{ noteId: 404, path: "Languages/Gone.md" }],
    };
    const apply = jest.fn().mockResolvedValue(appliedResult(plan.report, 1));
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const applyButton = await screen.findByRole("button", { name: "Apply" });
    const confirmation = await screen.findByRole("checkbox", {
      name: "Delete 1 note from the vault",
    });

    // then
    expect(applyButton).toBeDisabled();
    expect(screen.getByText("1 decision left")).toBeVisible();
    await user.click(confirmation);
    expect(applyButton).toBeEnabled();
    await user.click(applyButton);
    expect(apply).toHaveBeenCalledWith(
      plan,
      {},
      true,
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  test("given an Anki note deletion when the review settles then Apply waits for the Anki confirmation", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      noteDeletions: [{ front: "Gone in Anki", noteId: 404 }],
      report: { ...emptyReport, deleted: 1, purgedRecords: 1 },
    };
    const apply = jest.fn().mockResolvedValue(appliedResult(plan.report, 1));
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const applyButton = await screen.findByRole("button", { name: "Apply" });
    const confirmation = await screen.findByRole("checkbox", {
      name: "Delete 1 note from Anki",
    });

    // then
    expect(applyButton).toBeDisabled();
    expect(screen.getByText("1 decision left")).toBeVisible();
    await user.click(confirmation);
    expect(applyButton).toBeEnabled();
    await user.click(applyButton);
    expect(apply).toHaveBeenCalledWith(
      plan,
      {},
      true,
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  test("given only forgotten records when the review settles then the deletions section carries the confirmation", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      report: { ...emptyReport, purgedRecords: 1 },
      vaultDeletions: [{ noteId: 404, path: null }],
    };
    const apply = jest.fn().mockResolvedValue(appliedResult(plan.report, 1));
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const applyButton = await screen.findByRole("button", { name: "Apply" });
    const confirmation = await screen.findByRole("checkbox", {
      name: "Forget 1 record whose Anki note is gone",
    });

    // then
    expect(applyButton).toBeDisabled();
    await user.click(confirmation);
    expect(applyButton).toBeEnabled();
    await user.click(applyButton);
    expect(apply).toHaveBeenCalledWith(
      plan,
      {},
      true,
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  test("given every destructive case when all are confirmed then Apply writes the plan", async () => {
    // given
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      noteDeletions: [{ front: "Gone in Anki", noteId: 403 }],
      report: { ...emptyReport, deleted: 2, purgedRecords: 3 },
      vaultDeletions: [
        { noteId: 401, path: "Languages/Gone.md" },
        { noteId: 402, path: null },
      ],
    };
    const apply = jest.fn().mockResolvedValue(appliedResult(plan.report, 3));
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: () => Promise.resolve(plan),
      saveMappings: async () => undefined,
    };
    const labels = [
      "Delete 1 note from the vault",
      "Delete 1 note from Anki",
      "Forget 1 record whose Anki note is gone",
    ];

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    const applyButton = await screen.findByRole("button", { name: "Apply" });
    for (const label of labels) {
      await user.click(await screen.findByRole("checkbox", { name: label }));
    }
    await user.click(applyButton);

    // then
    expect(apply).toHaveBeenCalledWith(
      plan,
      {},
      true,
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  test("given Apply fails when Retry is pressed then the plan is rebuilt and the apply is not repeated", async () => {
    // given
    jest.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const plan: SyncPlan = {
      ...emptyPlan,
      conflicts: [conflictWith(101, "Mine")],
      report: {
        ...emptyReport,
        decks: [{ ...emptyDeckReport("Languages"), conflicts: 1 }],
      },
    };
    const apply = jest.fn().mockRejectedValue(new Error("Anki write failed"));
    const planAction = jest.fn().mockResolvedValue(plan);
    const actions = {
      apply,
      mappingModels: async () => [],
      plan: planAction,
      saveMappings: async () => undefined,
    };
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("radio", { name: "Push" }));
    await user.click(await screen.findByRole("button", { name: "Apply" }));

    // when
    await user.click(await screen.findByRole("button", { name: "Retry" }));

    // then
    expect(planAction).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: "Apply" })).toBeVisible();
  });

  test("given a plan that reports progress when the host mounts then the counter advances", async () => {
    // given
    const reports = [3, 7];
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: (onScanned: (scanned: number) => void) => {
        for (const report of reports) {
          onScanned(report);
        }
        return pending.promise;
      },
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);

    // then
    expect(screen.getByText("Scanning… 7 notes")).toBeVisible();
    pending.resolve(planWithConflicts);
    expect(await screen.findByText("2 conflicts")).toBeVisible();
  });

  test("given a plan with no sections when it settles then the empty line is shown", async () => {
    // given
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);

    // then
    pending.resolve(emptyPlan);
    expect(await screen.findByText("No changes")).toBeVisible();
  });

  test("given a failing plan when it settles then the failed phase shows the reason and logs its stack", async () => {
    // given
    const logError = jest
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    const plan = jest.fn().mockRejectedValue(new Error("Anki is not running."));
    const actions = {
      mappingModels: async () => [],
      plan,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);

    // then
    expect(await screen.findByText("The scan failed")).toBeVisible();
    expect(screen.getByText("Anki is not running.")).toBeVisible();
    expect(logError).toHaveBeenCalledWith(
      "sync plan failed",
      expect.stringContaining("Anki is not running."),
    );
  });

  test("given a failing plan when Retry is pressed then the plan runs again and the review follows", async () => {
    // given
    const user = userEvent.setup();
    const plan = jest
      .fn()
      .mockRejectedValueOnce(new Error("Anki is not running."))
      .mockResolvedValueOnce(planWithConflicts);
    const actions = {
      mappingModels: async () => [],
      plan,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Retry" }));

    // then
    expect(await screen.findByText("2 conflicts")).toBeVisible();
    expect(plan).toHaveBeenCalledTimes(2);
  });

  test("given a failing plan that reported progress when Retry is pressed then the counter starts from 0", async () => {
    // given
    const user = userEvent.setup();
    const plan = jest
      .fn()
      .mockImplementationOnce((onScanned: (scanned: number) => void) => {
        onScanned(5);
        return Promise.reject(new Error("Anki is not running."));
      })
      .mockImplementation(() => deferred<SyncPlan>().promise);
    const actions = {
      mappingModels: async () => [],
      plan,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Retry" }));

    // then
    expect(screen.getByText("Scanning… 0 notes")).toBeVisible();
  });

  test("given a plan carrying a push when the section is expanded then the review lists the row", async () => {
    // given
    const user = userEvent.setup();
    const title = "What is 2 + 2?";
    const noteId = 101;
    const note = new CustomMappedNote({
      modelName: "Basic",
      deckName: "Languages",
      fields: { [ankiFieldNames.front]: title },
      noteId,
      reversed: false,
    });
    const deckReport = { ...emptyDeckReport("Languages"), pushed: 1 };
    const pushedPlan: SyncPlan = {
      ...emptyPlan,
      pushes: [
        {
          file: "Languages/Q-101.md",
          hash: "hash",
          mediaHash: "",
          note,
          source: { fields: {}, noteId, tags: [] },
        },
      ],
      report: { ...emptyReport, decks: [deckReport] },
    };
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    pending.resolve(pushedPlan);
    await user.click(await screen.findByText("Updates pushed to Anki"));

    // then
    expect(await screen.findByText(title)).toBeVisible();
  });

  test("given the host when Close is pressed then onClose fires", async () => {
    // given
    const user = userEvent.setup();
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };
    const close = jest.fn();

    // when
    render(<SyncDialogHost actions={actions} onClose={close} />);
    await user.click(screen.getByRole("button", { name: "Close" }));

    // then
    expect(close).toHaveBeenCalledTimes(1);
  });

  test("given an in-flight plan when the host unmounts then the result is ignored", async () => {
    // given
    const pending = deferred<SyncPlan>();
    const actions = {
      mappingModels: async () => [],
      plan: () => pending.promise,
      saveMappings: async () => undefined,
    };
    const { unmount } = render(
      <SyncDialogHost actions={actions} onClose={onClose} />,
    );

    // when
    unmount();
    pending.resolve(planWithConflicts);

    // then
    await Promise.resolve();
    expect(screen.queryByText("2 conflicts")).not.toBeInTheDocument();
  });

  test("given an in-flight plan when progress arrives after the unmount then it is ignored", async () => {
    // given
    const pending = deferred<SyncPlan>();
    let report: ((scanned: number) => void) | undefined;
    const actions = {
      mappingModels: async () => [],
      plan: (onScanned: (scanned: number) => void) => {
        report = onScanned;
        return pending.promise;
      },
      saveMappings: async () => undefined,
    };
    const { unmount } = render(
      <SyncDialogHost actions={actions} onClose={onClose} />,
    );

    // when
    unmount();
    report?.(7);

    // then
    await Promise.resolve();
    expect(screen.queryByText("Scanning… 7 notes")).not.toBeInTheDocument();
  });

  test("given a plan naming blocked models when Map fields is pressed then the review stays until the models arrive", async () => {
    // given
    const user = userEvent.setup();
    const pending = deferred<SyncMappingModel[]>();
    const mappingModels = jest.fn().mockReturnValue(pending.promise);
    const actions = {
      mappingModels,
      plan: () => Promise.resolve(blockedPlan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));

    // then
    expect(mappingModels).toHaveBeenCalledWith([blockedModel]);
    expect(screen.getByText("Needs mapping")).toBeVisible();
    pending.resolve([exoticModel]);
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(screen.getByText("Beta")).toBeVisible();
  });

  test("given a plan naming blocked models when the group is expanded then the notes list under their model", async () => {
    // given
    const user = userEvent.setup();
    const actions = {
      mappingModels: async () => [],
      plan: () => Promise.resolve(blockedPlan),
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByText("Exotic"));

    // then
    expect(await screen.findByText("Q")).toBeVisible();
    expect(screen.getByText("R")).toBeVisible();
    expect(screen.getAllByText("No pack")).toHaveLength(2);
  });

  test("given the mapping screen when Save is pressed then the review returns without a write", async () => {
    // given
    const user = userEvent.setup();
    const mappingModels = jest.fn().mockResolvedValue([exoticModel]);
    const actions = {
      mappingModels,
      plan: () => Promise.resolve(blockedPlan),
      saveMappings: async () => undefined,
    };
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByText("Alpha");

    // when
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(await screen.findByText("Needs mapping")).toBeVisible();
    expect(mappingModels).toHaveBeenCalledTimes(1);
  });

  test("given a failing model fetch when Map fields is pressed then the failure shows and Retry re-plans", async () => {
    // given
    const user = userEvent.setup();
    const logError = jest
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    const plan = jest.fn().mockResolvedValue(blockedPlan);
    const mappingModels = jest
      .fn()
      .mockRejectedValue(new Error("Anki is not running."));
    const actions = {
      mappingModels,
      plan,
      saveMappings: async () => undefined,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));

    // then
    expect(await screen.findByText("The scan failed")).toBeVisible();
    expect(screen.getByText("Anki is not running.")).toBeVisible();
    expect(logError).toHaveBeenCalledWith(
      "mapping models failed",
      expect.stringContaining("Anki is not running."),
    );
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("button", { name: "Map fields" }),
    ).toBeVisible();
    expect(plan).toHaveBeenCalledTimes(2);
  });

  test("given the models arrive when nothing is touched then nothing is written", async () => {
    // given
    const user = userEvent.setup();
    const saveMappings = jest.fn().mockResolvedValue(undefined);
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([completeModel]),
      plan: () => Promise.resolve(completePlan),
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });

    // then
    expect(saveMappings).not.toHaveBeenCalled();
  });

  test("given a fully auto-mapped model when Save is pressed then the mappings save and the plan re-runs", async () => {
    // given
    const user = userEvent.setup();
    const saveMappings = jest.fn().mockResolvedValue(undefined);
    const plan = jest.fn().mockResolvedValue(completePlan);
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([completeModel]),
      plan,
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(await screen.findByText("Needs mapping")).toBeVisible();
    expect(saveMappings).toHaveBeenCalledWith([completeModel], {
      Fancy: { Back: "Back", Front: "Front" },
    });
    expect(plan).toHaveBeenCalledTimes(2);
  });

  test("given a model whose id differs from its name when Save is pressed then the mapping keys by the model name", async () => {
    // given
    const user = userEvent.setup();
    const saveMappings = jest.fn().mockResolvedValue(undefined);
    const plan = jest.fn().mockResolvedValue(completePlan);
    const renamedModel: SyncMappingModel = {
      ...completeModel,
      id: "fancy-1",
    };
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([renamedModel]),
      plan,
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(await screen.findByText("Needs mapping")).toBeVisible();
    expect(saveMappings).toHaveBeenCalledWith([renamedModel], {
      Fancy: { Back: "Back", Front: "Front" },
    });
  });

  test("given a save in flight when Save is pressed again then only one save runs", async () => {
    // given
    const user = userEvent.setup();
    const pending = deferred<void>();
    const saveMappings = jest.fn().mockReturnValue(pending.promise);
    const plan = jest.fn().mockResolvedValue(completePlan);
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([completeModel]),
      plan,
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(saveMappings).toHaveBeenCalledTimes(1);
    pending.resolve();
    expect(await screen.findByText("Needs mapping")).toBeVisible();
    expect(plan).toHaveBeenCalledTimes(2);
  });

  test("given a failing save when Save is pressed then the mapping screen shows the reason and Retry saves again", async () => {
    // given
    const user = userEvent.setup();
    const logError = jest
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    const saveMappings = jest
      .fn()
      .mockRejectedValueOnce(new Error("Anki is not running."))
      .mockResolvedValueOnce(undefined);
    const plan = jest.fn().mockResolvedValue(completePlan);
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([completeModel]),
      plan,
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });
    await user.click(screen.getByRole("button", { name: "Save" }));

    // then
    expect(
      await screen.findByText(
        "Saving the mappings failed: Anki is not running.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Needs mapping")).toBeVisible();
    expect(saveMappings).toHaveBeenCalledTimes(2);
    expect(plan).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalledWith(
      "saving the mappings failed",
      expect.stringContaining("Anki is not running."),
    );
  });

  test("given a failing save when Keep editing is pressed then the mapping buttons return", async () => {
    // given
    const user = userEvent.setup();
    const logError = jest
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    const saveMappings = jest
      .fn()
      .mockRejectedValueOnce(new Error("Anki is not running."));
    const plan = jest.fn().mockResolvedValue(completePlan);
    const actions = {
      mappingModels: jest.fn().mockResolvedValue([completeModel]),
      plan,
      saveMappings,
    };

    // when
    render(<SyncDialogHost actions={actions} onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Map fields" }));
    await screen.findByRole("button", { name: "Save" });
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Saving the mappings failed: Anki is not running.");

    // when
    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    // then
    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(saveMappings).toHaveBeenCalledTimes(1);
    expect(plan).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledWith(
      "saving the mappings failed",
      expect.stringContaining("Anki is not running."),
    );
  });
});
