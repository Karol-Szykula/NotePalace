/**
 * @jest-environment jsdom
 *
 * User-perspective tests for the export wizard notes page: every row states
 * what will happen, only notes that will really be written are selected,
 * and every forceable row offers a "Forced" switch that takes Obsidian's
 * version no matter the state, in bulk or for one note.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Anki } from "src/services/anki/anki";
import { NotesPreview } from "src/gui/note-transfer-wizard/export/components/NotesPreview";
import type { Vault as ObsidianVault } from "obsidian";
import { App } from "obsidian-test-mocks/obsidian";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";
import { AnkiConnectMock } from "../../../../../mocks/anki-connect";
import { messagePattern } from "src/gui/note-transfer-wizard/shared/utils/summary-patterns";
import { plural, t } from "src/i18n";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const forcedDiverged = t("force.outcome", {
  force: t("force.label"),
  outcome: t("decision.synced.diverged.export.forcedOutcome"),
});

function previewNote(noteId: number, mod: number, front: string) {
  return {
    noteId,
    mod,
    modelName: "Basic",
    fields: { Front: { value: `<p>${front}</p>` } },
    tags: [] as string[],
    cards: [7],
  };
}

type PreviewNote = ReturnType<typeof previewNote>;

interface PreviewScenario {
  files: Record<string, string>;
  forcedNoteIds?: Record<number, boolean>;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
  notes: PreviewNote[];
}

function previewNotes(): PreviewNote[] {
  return [
    previewNote(101, 100, "Up to date card"),
    previewNote(104, 100, "Vault newer card"),
    previewNote(105, 500, "Both changed card"),
  ];
}

function respondWithNotes(notes: PreviewNote[]): void {
  AnkiConnectMock.setResponder((request) => {
    if (request.action === "notesInfo") {
      const params = request.params as { notes: number[] };
      return {
        result: notes.filter((note) => params.notes.includes(note.noteId)),
        error: null,
      };
    }
    return { result: null, error: null };
  });
}

function noteBlock(front: string, id: number | null): string {
  const lines = ["```note-form", `front: ${front}`, "back: B", 'tags: ""'];
  if (id !== null) {
    lines.push(`id: ${id}`);
  }
  lines.push("```");
  return lines.join("\n");
}

async function previewRecords(): Promise<Record<number, NoteLifecycleRecord>> {
  return {
    101: syncedCleanRecord(
      100,
      await computeContentHash("Up to date card", "B", "", "Basic"),
      0,
    ),
    104: syncedCleanRecord(
      100,
      await computeContentHash("Anki side text", "B", "", "Basic"),
      0,
    ),
    105: syncedCleanRecord(100, "stale", 0),
  };
}

async function defaultPreviewScenario(): Promise<PreviewScenario> {
  return {
    files: {
      "Languages/Fresh.md": `${noteBlock("Fresh note", null)}\n`,
      "Languages/Up to date-101.md": `${noteBlock("Up to date card", 101)}\n`,
      "Languages/Vault newer-104.md": `${noteBlock("Vault newer card", 104)}\n`,
      "Languages/Both changed-105.md": `${noteBlock("Both changed card", 105)}\n`,
    },
    noteLifecycle: await previewRecords(),
    notes: previewNotes(),
  };
}

async function renderPreview(scenarioOverride?: PreviewScenario) {
  const scenario = scenarioOverride ?? (await defaultPreviewScenario());
  respondWithNotes(scenario.notes);
  const onNotesSelectedToExportChange = jest.fn();
  const onForcedNoteIdsChange = jest.fn();
  const onStatusesLoaded = jest.fn();
  const onPageChange = jest.fn();
  const onTotalPagesChange = jest.fn();
  const app = App.createConfigured__({
    files: scenario.files,
  });
  const vault = app.vault as unknown as ObsidianVault;
  render(
    <NotesPreview
      anki={new Anki()}
      currentPage={0}
      deckName="Languages"
      forcedNoteIds={scenario.forcedNoteIds ?? {}}
      ignoredDirectories=""
      noteLifecycle={scenario.noteLifecycle}
      notesSelectedToExport={{}}
      onForcedNoteIdsChange={onForcedNoteIdsChange}
      onNotesSelectedToExportChange={onNotesSelectedToExportChange}
      onPageChange={onPageChange}
      onStatusesLoaded={onStatusesLoaded}
      onTotalPagesChange={onTotalPagesChange}
      totalPages={1}
      vault={vault}
    />,
  );
  return {
    onForcedNoteIdsChange,
    onNotesSelectedToExportChange,
    onStatusesLoaded,
  };
}

function previewRow(summaryText: string): HTMLElement {
  const summary = screen.getByText(summaryText);
  const row = summary.closest(
    "div.notepalace-note-export-wizard-modal__preview-row",
  );
  if (row === null) {
    throw new Error(`No preview row found for ${summaryText}`);
  }
  return row as HTMLElement;
}

describe("NotesPreview", () => {
  test("given a new block without an id when the preview renders then its row is locked checked", async () => {
    // given
    await renderPreview();
    await screen.findByText("Fresh note");

    // when
    const row = previewRow("Fresh note");
    const box = within(row).getByRole("checkbox", { name: /^Select / });

    // then
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
  });

  test("given an unchanged block when the preview renders then it says nothing will be written", async () => {
    // given
    await renderPreview();
    await screen.findByText("Up to date card");

    // when
    const row = previewRow("Up to date card");

    // then
    expect(
      within(row).getByRole("group", {
        name: messagePattern("decision.synced.clean.export.rationale"),
      }),
    ).toBeInTheDocument();
  });

  test("given a vault-newer block when the preview renders then it says it will push", async () => {
    // given
    await renderPreview();
    await screen.findByText("Vault newer card");

    // when
    const row = previewRow("Vault newer card");

    // then
    expect(
      within(row).getByRole("group", {
        name: messagePattern("decision.synced.vaultNewer.export.rationale"),
      }),
    ).toBeInTheDocument();
  });

  test("given a block when expanded then the details show its back and file path", async () => {
    // given
    await renderPreview();
    await screen.findByText("Up to date card");

    // when
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Expand Up to date card" }));

    // then
    const row = previewRow("Up to date card");
    expect(within(row).getByText("B")).toBeInTheDocument();
    expect(
      within(row).getByText("Languages/Up to date-101.md"),
    ).toBeInTheDocument();
  });

  test("given a diverged block when force is clicked on then it is forced and selected", async () => {
    // given
    const { onForcedNoteIdsChange, onNotesSelectedToExportChange } =
      await renderPreview();
    await screen.findByText("Both changed card");

    // when
    await userEvent.setup().click(
      within(previewRow("Both changed card")).getByRole("switch", {
        name: forcedDiverged,
      }),
    );

    // then
    expect(onForcedNoteIdsChange).toHaveBeenCalledWith({ 105: true });
    expect(onNotesSelectedToExportChange).toHaveBeenCalledWith(
      expect.objectContaining({ 105: true }),
    );
  });

  test("given notes left undecided when the page is forced then every forceable one is forced", async () => {
    // given
    const { onForcedNoteIdsChange, onNotesSelectedToExportChange } =
      await renderPreview();
    const forceAll = await screen.findByRole("switch", {
      name: "Force all notes on this page",
    });

    // when
    await userEvent.setup().click(forceAll);

    // then
    expect(onForcedNoteIdsChange).toHaveBeenCalledWith({ 105: true });
    expect(onNotesSelectedToExportChange).toHaveBeenCalledWith(
      expect.objectContaining({ 105: true }),
    );
  });

  test("given classified blocks when loaded then statuses are reported without the new ones", async () => {
    // given
    const { onStatusesLoaded } = await renderPreview();
    await screen.findByText("Fresh note");

    // then
    expect(onStatusesLoaded).toHaveBeenCalledWith({
      101: "synced.clean",
      104: "synced.vaultNewer",
      105: "synced.diverged",
    });
  });
});

test("given two files with the same note id when the preview renders then the banner names it and neither row is selected", async () => {
  // given
  const scenario = await defaultPreviewScenario();
  scenario.files["Languages/Copy-104.md"] =
    `${noteBlock("Vault newer card", 104)}\n`;

  // when
  await renderPreview(scenario);
  const boxes = await screen.findAllByRole("checkbox", {
    name: "Select Vault newer card",
  });

  // then
  expect(
    screen.getByText(plural("preview.duplicateWarning", 1, { ids: "104" })),
  ).toBeInTheDocument();
  expect(boxes).toHaveLength(2);
  for (const box of boxes) {
    expect(box).not.toBeChecked();
  }
});

test("given a file holding two blocks when the preview renders then the banner names it", async () => {
  // given
  const scenario = await defaultPreviewScenario();
  scenario.files["Languages/Shared.md"] =
    `${noteBlock("First card", 106)}\n${noteBlock("Second card", 107)}\n`;

  // when
  await renderPreview(scenario);

  // then
  expect(
    await screen.findByText(
      plural("preview.invalidFilesWarning", 1, {
        files: t("preview.invalidFileDetail", {
          blocks: 2,
          path: "Languages/Shared.md",
        }),
      }),
    ),
  ).toBeInTheDocument();
});

test("given a valid block whose id also sits in a file with two blocks when the preview renders then its row is not selected", async () => {
  // given
  const scenario = await defaultPreviewScenario();
  scenario.files["Languages/Shared.md"] =
    `${noteBlock("Vault newer card", 104)}\n${noteBlock("Other card", 108)}\n`;

  // when
  await renderPreview(scenario);
  const box = await screen.findByRole("checkbox", {
    name: "Select Vault newer card",
  });

  // then
  expect(box).not.toBeChecked();
  expect(
    screen.getByRole("group", { name: messagePattern("preview.invalidRow") }),
  ).toBeInTheDocument();
});
