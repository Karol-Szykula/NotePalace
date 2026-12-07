/**
 * @jest-environment jsdom
 *
 * The dialog puts the body in its middle only when the report has something to
 * show, and says so in its own class when it does not.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SyncReport } from "src/services/commands/sync/report";
import {
  type SyncDialogPhase,
  SyncDialog,
} from "src/gui/sync-dialog/SyncDialog";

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

const onClose = (): void => undefined;

describe("SyncDialog", () => {
  test("given no report when rendered then the body is absent and the dialog is empty", () => {
    // given
    const dialogProps = { onClose };

    // when
    const { container } = render(<SyncDialog {...dialogProps} />);

    // then
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("No changes")).toBeVisible();
  });

  test("given scanning when rendered then the line replaces the summary and the body", () => {
    // given
    const scanning = { scanned: 12 };

    // when
    const { container } = render(
      <SyncDialog
        onClose={onClose}
        phase={{ kind: "scanning", ...scanning }}
      />,
    );

    // then
    expect(screen.getByText("Scanning… 12 notes")).toBeVisible();
    expect(
      container.querySelector(".notepalace-sync-dialog__summary"),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });

  test("given an applying phase when rendered then the body and the summary are absent", () => {
    // given
    const phase: SyncDialogPhase = { applied: 12, kind: "applying", total: 30 };

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} phase={phase} />,
    );

    // then
    expect(screen.getByText("Applying 12 of 30")).toBeVisible();
    expect(
      container.querySelector(".notepalace-sync-dialog__summary"),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
  });

  test("given a done phase when rendered then the body and the summary are absent", () => {
    // given
    const phase: SyncDialogPhase = { applied: 12, kind: "done" };

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} phase={phase} />,
    );

    // then
    expect(screen.getByText("Sync finished. 12 changes.")).toBeVisible();
    expect(
      container.querySelector(".notepalace-sync-dialog__summary"),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
  });

  test("given a failed phase when rendered then the body and the summary are absent", () => {
    // given
    const phase: SyncDialogPhase = {
      kind: "failed",
      onRetry: jest.fn(),
      reason: "Anki is not running.",
    };

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} phase={phase} />,
    );

    // then
    expect(screen.getByText("Anki is not running.")).toBeVisible();
    expect(
      container.querySelector(".notepalace-sync-dialog__summary"),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });

  test("given a report with a section when rendered then the body renders it", () => {
    // given
    const report = reportWithConflicts;

    // when
    const { container } = render(
      <SyncDialog onClose={onClose} phase={{ kind: "review", report }} />,
    );

    // then
    expect(
      container.querySelector(".notepalace-sync-dialog__body"),
    ).toBeInTheDocument();
    expect(screen.getByText("Conflicts")).toBeVisible();
    expect(container.firstElementChild).not.toHaveClass(
      "notepalace-sync-dialog--empty",
    );
  });

  test("given a review phase with onMapFields when the button is pressed then the callback fires", async () => {
    // given
    const user = userEvent.setup();
    const onMapFields = jest.fn();
    const report: SyncReport = {
      ...emptyReport,
      decks: [
        {
          awaitingImport: 0,
          conflicts: 0,
          created: 0,
          deckName: "Default",
          exported: 0,
          missing: 0,
          pushed: 0,
          skippedImport: 0,
          skippedUnmapped: 2,
          upToDate: 0,
        },
      ],
    };

    // when
    render(
      <SyncDialog
        onClose={onClose}
        phase={{ kind: "review", onMapFields, report }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Map fields" }));

    // then
    expect(onMapFields).toHaveBeenCalledTimes(1);
  });

  test("given the mapping view when rendered then it lists the models under the Map fields title", () => {
    // given
    const models = [
      {
        count: 2,
        fields: ["Front", "Back"],
        id: "basic",
        modelName: "Vocabulary notes",
        sampleValues: { Back: "Paris", Front: "The capital of France" },
      },
      {
        count: 1,
        fields: ["Text"],
        id: "cloze",
        modelName: "Kanji",
        sampleValues: { Text: "The capital of France is a city." },
      },
    ];

    // when
    render(
      <SyncDialog
        onClose={onClose}
        view={{
          isDirty: false,
          isSaving: false,
          kind: "mapping",
          mappings: {},
          models,
          onCancel: () => undefined,
          onDismissSaveFailure: () => undefined,
          onMappingsChange: () => undefined,
          onSave: () => undefined,
          saveFailure: null,
        }}
      />,
    );

    // then
    expect(screen.getByRole("heading", { name: "Map fields" })).toBeVisible();
    expect(screen.getByText("Vocabulary notes")).toBeVisible();
    expect(screen.getByText("Kanji")).toBeVisible();
    expect(screen.getAllByRole("combobox")).toHaveLength(3);
  });

  test("given the mapping view when rendered then the footer offers Save and Cancel instead of Close", () => {
    // given
    const view = {
      isDirty: false,
      kind: "mapping" as const,
      mappings: {},
      models: [],
      isSaving: false,
      onCancel: () => undefined,
      onDismissSaveFailure: () => undefined,
      onMappingsChange: () => undefined,
      onSave: () => undefined,
      saveFailure: null,
    };

    // when
    render(<SyncDialog onClose={onClose} view={view} />);

    // then
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Close" }),
    ).not.toBeInTheDocument();
  });

  test("given no view when rendered then the title stays the sync one", () => {
    // given
    const dialogProps = { onClose };

    // when
    render(<SyncDialog {...dialogProps} />);

    // then
    expect(
      screen.getByRole("heading", { name: "Sync with Anki" }),
    ).toBeVisible();
  });
});
