/**
 * @jest-environment jsdom
 *
 * User-perspective tests for the export execution page: automatic run
 * on open with progress and final report, without any buttons.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import { App } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { Anki } from "src/services/anki/anki";
import { ExportExecution } from "src/gui/note-transfer-wizard/export/components/ExportExecution";
import {
  createdPattern,
  messagePattern,
} from "src/gui/note-transfer-wizard/shared/utils/summary-patterns";
import type {
  ExportReport,
  ExportScope,
} from "src/services/commands/export/contract";
import { createSettings } from "../../../../../helpers/settings";
import { ankiResponder } from "../../../../../helpers/anki-responder";
import { AnkiConnectMock } from "../../../../../mocks/anki-connect";
import {
  basicAnkiNote,
  importStatusFixtures,
} from "../../../../../helpers/status-fixtures";
import { deletedPattern } from "src/gui/note-transfer-wizard/shared/utils/summary-patterns";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();
const noteId = 1234567890;

function noteBlock(front: string): string {
  return ["```note-form", `front: ${front}`, "back: B", 'tags: ""', "```"].join(
    "\n",
  );
}

function withLanguagesPrefix(
  files: Record<string, string>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    result[`Languages/${path}`] = content;
  }
  return result;
}

function renderExecution(
  files: Record<string, string> = {},
  noteLifecycle: Record<number, NoteLifecycleRecord> = {},
  scope: ExportScope = { deckName: "Languages", kind: "deck" },
) {
  const app = App.createConfigured__({ files });
  const onFinish = jest.fn();
  render(
    <ExportExecution
      anki={new Anki()}
      forcedNoteIds={{}}
      ignoredDirectories=""
      notesSelectedToExport={{}}
      onFinish={onFinish}
      scope={scope}
      settings={createSettings({ noteLifecycle })}
      vault={app.vault as unknown as ObsidianVault}
    />,
  );
  return { app, onFinish };
}

describe("ExportExecution", () => {
  test("given a new block when opened then runs the export and reports counts without any buttons", async () => {
    // given
    responder.respondWith();
    const { onFinish } = renderExecution({
      "Languages/Q.md": `${noteBlock("Q")}\n`,
    });

    // when
    const report = await screen.findByText(createdPattern);

    // then
    expect(report).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledTimes(1);
    const finished: ExportReport = onFinish.mock.calls[0][0];
    expect(finished).toMatchObject({
      created: 1,
      skipped: 0,
    });
  });

  test("given notes in two decks when the scoped execution runs then only the chosen deck is exported", async () => {
    // given
    responder.respondWith();
    const { onFinish } = renderExecution(
      {
        "Languages/Q.md": `${noteBlock("Q")}\n`,
        "Science/S.md": `${noteBlock("S")}\n`,
      },
      {},
      { deckName: "Languages", kind: "deck" },
    );

    // when
    await screen.findByText(createdPattern);

    // then
    const finished: ExportReport = onFinish.mock.calls[0][0];
    expect(finished).toMatchObject({ created: 1, updated: 0 });
    const created = responder.state.requests
      .filter((request) => request.action === "addNotes")
      .flatMap((request) => {
        const params = request.params as { notes?: { deckName?: string }[] };
        return (params.notes ?? []).map((note) => note.deckName);
      });
    expect(created).toEqual(["Languages"]);
  });

  test("given a failing write when opened then shows the error and notifies nothing", async () => {
    // given
    responder.respondWith();
    const { app, onFinish } = renderExecution({
      "Languages/Q.md": `${noteBlock("Q")}\n`,
    });
    const failure = new Error("ENOENT: no such file or directory");
    jest.spyOn(app.vault, "modify").mockRejectedValueOnce(failure);

    // when
    const message = await screen.findByText(
      messagePattern("notice.exportFailed", "ENOENT"),
    );

    // then
    expect(message).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  test.each([
    ["synced.ankiNewer", importStatusFixtures["synced.ankiNewer"]],
    ["synced.diverged", importStatusFixtures["synced.diverged"]],
  ])(
    "given a %s note left unforced when execution runs then report names left to Sync",
    async (_status, { ankiMod, buildFixture }) => {
      // given
      responder.respondWith({
        notes: [basicAnkiNote(noteId, ankiMod)],
      });
      const fixture = await buildFixture(noteId);
      const { onFinish } = renderExecution(
        withLanguagesPrefix(fixture.files),
        fixture.noteLifecycle,
      );

      // when
      const report = await screen.findByText(
        messagePattern("report.leftToSync", "1"),
      );

      // then
      expect(report).toBeInTheDocument();
      expect(onFinish).toHaveBeenCalledTimes(1);
      const finished: ExportReport = onFinish.mock.calls[0][0];
      expect(finished.skippedForSync).toBe(1);
    },
  );

  test("given a vaultOnly.ankiDeleted note left unforced when execution runs then report names skipped as deleted", async () => {
    // given
    responder.respondWith({ notes: [] });
    const fixture =
      await importStatusFixtures["vaultOnly.ankiDeleted"].buildFixture(noteId);
    const { onFinish } = renderExecution(
      withLanguagesPrefix(fixture.files),
      fixture.noteLifecycle,
    );

    // when
    const report = await screen.findByText(deletedPattern);

    // then
    expect(report).toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledTimes(1);
    const finished: ExportReport = onFinish.mock.calls[0][0];
    expect(finished.skippedDeleted).toBe(1);
  });
});
