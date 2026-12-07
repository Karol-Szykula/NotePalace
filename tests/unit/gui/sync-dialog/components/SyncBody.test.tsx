/**
 * @jest-environment jsdom
 *
 * The body lists the categories the report has something for, in one order,
 * builds the rows it can from the report, and renders nothing when it is empty.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen, within } from "@testing-library/react";
import type { SyncReport } from "src/services/commands/sync/report";
import {
  type SyncRows,
  SyncBody,
} from "src/gui/sync-dialog/components/SyncBody";
import type { DeletionConfirmation } from "src/gui/sync-dialog/components/SyncDeletionConfirmation";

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

const quietDeck = {
  awaitingImport: 0,
  conflicts: 0,
  created: 0,
  deckName: "Default",
  exported: 0,
  missing: 0,
  pushed: 0,
  skippedImport: 0,
  skippedUnmapped: 0,
  upToDate: 7,
};

const twoSectionsReport: SyncReport = {
  ...emptyReport,
  decks: [{ ...quietDeck, conflicts: 3, upToDate: 0 }],
  deleted: 2,
  purgedRecords: 2,
};

describe("SyncBody", () => {
  test("given only conflicts and deletions when rendered then both sections are shown open", () => {
    // given
    const report = twoSectionsReport;

    // when
    render(<SyncBody report={report} />);

    // then
    expect(screen.getAllByRole("group")).toHaveLength(2);
    expect(screen.getByText("Conflicts").closest("details")).toHaveAttribute(
      "open",
    );
    expect(screen.getByText("Deletions").closest("details")).toHaveAttribute(
      "open",
    );
  });

  test("given every counter zero when rendered then nothing is rendered", () => {
    // given
    const report = emptyReport;

    // when
    const { container } = render(<SyncBody report={report} />);

    // then
    expect(container).toBeEmptyDOMElement();
  });

  test("given a quiet category when rendered then its section is folded", () => {
    // given
    const report: SyncReport = { ...emptyReport, decks: [quietDeck] };

    // when
    render(<SyncBody report={report} />);

    // then
    expect(
      screen.getByText("Up to date").closest("details"),
    ).not.toHaveAttribute("open");
  });

  test("given a report when rendered then each section carries its count", () => {
    // given
    const report = twoSectionsReport;

    // when
    render(<SyncBody report={report} />);

    // then
    const conflicts = screen.getByText("Conflicts").closest("details");
    const deletions = screen.getByText("Deletions").closest("details");
    expect(conflicts).not.toBeNull();
    expect(deletions).not.toBeNull();
    if (conflicts === null || deletions === null) {
      throw new Error("sections missing");
    }
    expect(within(conflicts).getByText("3")).toBeVisible();
    expect(within(deletions).getByText("2")).toBeVisible();
  });

  test("given invalid files when rendered then each one is a reference row", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      invalid: 1,
      invalidFiles: [{ blocks: 2, path: "Archive/Old notes.md" }],
    };

    // when
    render(<SyncBody report={report} />);

    // then
    expect(screen.getByText("Archive/Old notes.md")).toBeVisible();
    expect(screen.getByText("2 note-form blocks")).toBeVisible();
  });

  test("given duplicate note ids when rendered then each one lists its paths", () => {
    // given
    const paths = ["Languages/French/Verbs.md", "Archive/Verbs.md"];
    const report: SyncReport = {
      ...emptyReport,
      duplicated: 1,
      duplicates: [{ noteId: 42, occurrences: 2, paths }],
    };

    // when
    render(<SyncBody report={report} />);

    // then
    expect(screen.getByText("Note 42")).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  test("given rows for a category when rendered then its section shows them", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, conflicts: 1, upToDate: 0 }],
    };
    const rows: SyncRows = {
      conflicts: [
        {
          chip: { kind: "conflict", label: "conflict", tooltip: "Conflict" },
          id: "sample",
          kind: "note",
          title: "Sample row",
        },
      ],
    };

    // when
    render(<SyncBody report={report} rows={rows} />);

    // then
    expect(screen.getByText("Sample row")).toBeVisible();
  });

  test("given three destructive cases when rendered then each confirmation sits before the deletion rows", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      deleted: 1,
      purgedRecords: 3,
    };
    const rows: SyncRows = {
      deletions: [
        {
          chip: {
            kind: "missing",
            label: "deleted",
            tooltip: "The file is gone from the vault",
          },
          id: "old-vocabulary",
          kind: "note",
          title: "Old vocabulary",
        },
      ],
    };
    const labels = [
      "Delete 1 note from the vault",
      "Delete 1 note from Anki",
      "Forget 1 record whose Anki note is gone",
    ];
    const confirmations: readonly DeletionConfirmation[] = [
      {
        count: 1,
        isConfirmed: false,
        kind: "deleteVault",
        onChange: () => undefined,
      },
      {
        count: 1,
        isConfirmed: false,
        kind: "deleteNote",
        onChange: () => undefined,
      },
      {
        count: 1,
        isConfirmed: false,
        kind: "forgetAnkiGone",
        onChange: () => undefined,
      },
    ];

    // when
    render(
      <SyncBody
        deletionConfirmations={confirmations}
        report={report}
        rows={rows}
      />,
    );

    // then
    const deletions = screen.getByText("Deletions").closest("details");
    if (deletions === null) {
      throw new Error("the deletions section is missing");
    }
    const text = deletions.textContent ?? "";
    for (const label of labels) {
      expect(
        within(deletions).getByRole("checkbox", { name: label }),
      ).toBeVisible();
      expect(text.indexOf(label)).toBeLessThan(text.indexOf("Old vocabulary"));
    }
  });

  test("given rows for a category with a zero counter when rendered then nothing is shown", () => {
    // given
    const rows: SyncRows = {
      conflicts: [
        {
          chip: { kind: "conflict", label: "conflict", tooltip: "Conflict" },
          id: "sample",
          kind: "note",
          title: "Sample row",
        },
      ],
    };

    // when
    const { container } = render(<SyncBody report={emptyReport} rows={rows} />);

    // then
    expect(container).toBeEmptyDOMElement();
  });

  test("given blocked models and a callback when rendered then the section carries a Map fields button", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, skippedUnmapped: 2, upToDate: 0 }],
    };
    const onMapFields = jest.fn();

    // when
    render(<SyncBody onMapFields={onMapFields} report={report} />);

    // then
    expect(screen.getByRole("button", { name: "Map fields" })).toBeVisible();
  });

  test("given blocked models and a callback when rendered then the header carries Map fields after the count", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, skippedUnmapped: 2, upToDate: 0 }],
    };
    const onMapFields = jest.fn();

    // when
    render(<SyncBody onMapFields={onMapFields} report={report} />);

    // then
    const header = screen.getByText("Needs mapping").closest("summary");
    const button = screen.getByRole("button", { name: "Map fields" });
    expect(header).toContainElement(button);
    expect(header?.lastElementChild).toBe(button);
  });

  test("given blocked models and no callback when rendered then there is no button", () => {
    // given
    const report: SyncReport = {
      ...emptyReport,
      decks: [{ ...quietDeck, skippedUnmapped: 2, upToDate: 0 }],
    };

    // when
    render(<SyncBody report={report} />);

    // then
    expect(
      screen.queryByRole("button", { name: "Map fields" }),
    ).not.toBeInTheDocument();
  });

  test("given no blocked models when rendered then no section carries the button", () => {
    // given
    const report = twoSectionsReport;
    const onMapFields = jest.fn();

    // when
    render(<SyncBody onMapFields={onMapFields} report={report} />);

    // then
    expect(
      screen.queryByRole("button", { name: "Map fields" }),
    ).not.toBeInTheDocument();
  });
});
