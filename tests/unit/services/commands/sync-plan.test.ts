/**
 * @jest-environment jsdom
 *
 * Sync builds a plan before it writes: planning is read-only, and applying the
 * plan produces the report the GUI sync already returns.
 */
import "obsidian-test-mocks/jest-setup";
import { TFile } from "obsidian-test-mocks/obsidian";
import { Anki } from "src/services/anki/anki";
import {
  applySync,
  executeSync,
  planSync,
  type SyncPlan,
  type SyncReport,
} from "src/services/commands/sync";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  formBlock,
  mutatingRequests,
  respondWithDecks,
  syncedSettings,
} from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

describe("planSync", () => {
  test("given an enrollment, a push and an import when planned then nothing is written", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-101.md": `${formBlock("Mine", "A", 101)}\n`,
      "Languages/Q-102.md": `${formBlock("Q", "A", 102)}\n`,
    });
    const settings = await syncedSettings({
      102: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({
      Languages: [
        basicAnkiNote(101, 100, "Q", "A", ["math"]),
        basicAnkiNote(102, 200, "Q2", "A", ["math"]),
      ],
    });
    const settingsBefore = JSON.parse(JSON.stringify(settings));
    const modify = jest.spyOn(vault, "modify");
    const create = jest.spyOn(vault, "create");
    const remove = jest.spyOn(vault, "delete");

    // when
    const plan: SyncPlan = await planSync(
      new Anki(),
      vault,
      settings,
      jsonEngine,
    );

    // then
    expect(modify).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(settings))).toEqual(settingsBefore);
    expect(mutatingRequests()).toEqual([]);
    expect(plan.enrollments).toHaveLength(1);
    expect(plan.decks[0]?.pushes).toHaveLength(1);
    expect(plan.decks[0]?.report).toMatchObject({
      awaitingImport: 1,
      pushed: 1,
    });
  });

  test("given a first-touch note when planned then its enrollment carries the front and the path", async () => {
    // given
    const noteId = 3333333333333;
    const front = "Q";
    const path = "Languages/Q-333.md";
    const vault = vaultWith({
      [path]: `${formBlock(front, "A", noteId)}\n`,
    });
    const settings = await syncedSettings({});
    respondWithDecks({
      Languages: [basicAnkiNote(noteId, 100, front, "A")],
    });

    // when
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);

    // then
    const enrollment = plan.enrollments[0];
    expect(enrollment?.front).toBe(front);
    expect(enrollment?.path).toBe(path);
  });

  test("given a plan over the vault when planned then the scan reports its progress", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-101.md": `${formBlock("Mine", "A", 101)}\n`,
      "Languages/Q-102.md": `${formBlock("Q", "A", 102)}\n`,
    });
    const settings = await syncedSettings({
      102: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({
      Languages: [
        basicAnkiNote(101, 100, "Q", "A", ["math"]),
        basicAnkiNote(102, 200, "Q2", "A", ["math"]),
      ],
    });
    const reports: number[] = [];

    // when
    await planSync(new Anki(), vault, settings, jsonEngine, (scanned) => {
      reports.push(scanned);
    });

    // then
    expect(reports).toEqual([1, 2]);
  });

  test("given a filled block and an Anki-deleted note when planned then both operations are listed", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-104.md": `${formBlock("Q", "A", 104)}\n`,
      "Languages/Q-105.md": `${formBlock("Q105", "A105", null)}\n`,
    });
    const settings = await syncedSettings({
      104: { back: "A", front: "Q", mod: 100 },
      105: { back: "A105", front: "Q105", mod: 100 },
    });
    respondWithDecks({
      Languages: [basicAnkiNote(105, 100, "Q105", "A105", ["math"])],
    });
    const modify = jest.spyOn(vault, "modify");
    const remove = jest.spyOn(vault, "delete");

    // when
    const plan: SyncPlan = await planSync(
      new Anki(),
      vault,
      settings,
      jsonEngine,
    );

    // then
    expect(modify).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(plan.blockIdFills).toHaveLength(1);
    expect(plan.blockIdFills[0]?.path).toBe("Languages/Q-105.md");
    expect(plan.deletions).toEqual([
      { noteId: 104, path: "Languages/Q-104.md" },
    ]);
    expect(plan.report).toMatchObject({ deleted: 1, purgedRecords: 1 });
    expect(plan.decks[0]?.report).toMatchObject({ upToDate: 1 });
  });
});

describe("applySync", () => {
  test("given a plan when applied then writes the same outcome as executeSync", async () => {
    // given
    const files = {
      "Languages/Q-101.md": `${formBlock("Mine", "A", 101)}\n`,
      "Languages/Q-102.md": `${formBlock("Q", "A", 102)}\n`,
    };
    const notes = [
      basicAnkiNote(101, 100, "Q", "A", ["math"]),
      basicAnkiNote(102, 200, "Q2", "A", ["math"]),
    ];
    const plannedVault = vaultWith(files);
    const plannedSettings = await syncedSettings({
      102: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: notes });
    const plan = await planSync(
      new Anki(),
      plannedVault,
      plannedSettings,
      jsonEngine,
    );

    // when
    const applied: SyncReport = await applySync(
      {
        anki: new Anki(),
        settings: plannedSettings,
        vault: plannedVault,
        yaml: jsonEngine,
      },
      plan,
    );

    // then
    const directVault = vaultWith(files);
    const directSettings = await syncedSettings({
      102: { back: "A", front: "Q", mod: 100 },
    });
    respondWithDecks({ Languages: notes });
    const direct: SyncReport = await executeSync(
      new Anki(),
      directVault,
      directSettings,
      jsonEngine,
    );
    expect(applied).toEqual(direct);
    expect(applied).toEqual(plan.report);
    expect(plannedSettings.noteLifecycle[102]?.lastMod).toBe(100);
    expect(directSettings.noteLifecycle[102]?.lastMod).toBe(100);
  });

  test("given a vault edit after planning a fill when applied then the edit survives", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-105.md": `${formBlock("Q105", "A105", null)}\n`,
    });
    const settings = await syncedSettings({
      105: { back: "A105", front: "Q105", mod: 100 },
    });
    respondWithDecks({
      Languages: [basicAnkiNote(105, 100, "Q105", "A105", ["math"])],
    });
    const plan = await planSync(new Anki(), vault, settings, jsonEngine);
    const file = vault.getAbstractFileByPath("Languages/Q-105.md");
    if (!(file instanceof TFile)) {
      throw new Error("planned file is gone");
    }
    await vault.modify(file, `${formBlock("Q105", "A105", null)}\nedited\n`);

    // when
    await applySync(
      { anki: new Anki(), settings, vault, yaml: jsonEngine },
      plan,
    );

    // then
    const content = await vault.read(file);
    expect(content).toContain('"id":105');
    expect(content).toContain("edited");
  });
});
