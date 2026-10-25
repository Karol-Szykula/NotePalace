/**
 * @jest-environment jsdom
 *
 * Contract: the export report names every note the run touched, with its vault
 * file, its Anki note id and what happened to it.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import {
  applyExportPlan,
  executeExport,
  scanVaultBlocks,
} from "src/services/commands/export/deck";
import { planExport } from "src/services/commands/export/plan";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { ankiResponder } from "../../../helpers/anki-responder";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";
import { jsonEngine } from "../../../helpers/json-engine";
import { basicAnkiNote, formBlock } from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();
const noteId = 1234567890;

const requestScope = { deckName: "Languages", kind: "deck" } as const;

async function exportVault(
  files: Record<string, string>,
  settings = createSettings(),
) {
  const vault = vaultWith(files);
  const report = await executeExport(
    new Anki(),
    vault,
    settings,
    {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: requestScope,
    },
    jsonEngine,
  );
  return report;
}

async function cleanRecord() {
  return syncedCleanRecord(
    100,
    await computeContentHash("Q", "A", "math", "Basic"),
    0,
  );
}

describe("export reports the notes it wrote", () => {
  test("given a vault-only block when exported then reports the created note with its file", async () => {
    // given
    responder.respondWith({ decks: { Languages: [] } });

    // when
    const report = await exportVault({
      "Languages/Q.md": `${formBlock("Q", "A", null)}\n`,
    });

    // then
    expect(report.exported).toEqual([
      {
        action: "created",
        file: "Languages/Q.md",
        noteId: 1_500_000,
      },
    ]);
  });

  test("given a vault-newer note when exported then reports the updated note", async () => {
    // given
    const record = await cleanRecord();
    responder.respondWith({ notes: [basicAnkiNote(noteId, 100)] });

    // when
    const report = await exportVault(
      { "Languages/VaultNewer.md": `${formBlock("Q edited", "A", noteId)}\n` },
      createSettings({ noteLifecycle: { [noteId]: record } }),
    );

    // then
    expect(report.updated).toBe(1);
    expect(report.exported).toEqual([
      {
        action: "updated",
        file: "Languages/VaultNewer.md",
        noteId,
      },
    ]);
  });

  test("given a linked note that is not tracked yet when exported then reports it as enrolled", async () => {
    // given
    responder.respondWith({ notes: [basicAnkiNote(noteId, 600)] });

    // when
    const report = await exportVault({
      "Languages/Linked.md": `${formBlock("Q", "A", noteId)}\n`,
    });

    // then
    expect(report.enrolled).toBe(1);
    expect(report.exported).toEqual([
      {
        action: "enrolled",
        file: "Languages/Linked.md",
        noteId,
      },
    ]);
  });

  test("given a previewed plan when applied then the preview report keeps no exported notes", async () => {
    // given
    responder.respondWith({ decks: { Languages: [] } });
    const vault = vaultWith({
      "Languages/Q.md": `${formBlock("Q", "A", null)}\n`,
    });
    const settings = createSettings();
    const scan = await scanVaultBlocks(vault, "", jsonEngine);
    const plan = await planExport(new Anki(), vault, settings, scan, {
      ignoredDirectories: "",
      previewStatuses: undefined,
      scope: requestScope,
    });

    // when
    const report = await applyExportPlan(
      new Anki(),
      vault,
      settings,
      plan,
      jsonEngine,
    );

    // then
    expect(plan.report.exported).toEqual([]);
    expect(report.exported).toHaveLength(1);
  });
});
