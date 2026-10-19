/**
 * @jest-environment jsdom
 *
 * Sync builds a plan before it writes: planning is read-only, and applying the
 * plan produces the report the GUI sync already returns.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { Anki } from "src/services/anki/anki";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import {
  applySync,
  executeSync,
  planSync,
  type SyncPlan,
  type SyncReport,
} from "src/services/commands/sync";
import type { ISettings } from "src/conf/settings";
import { createSettings } from "../../../helpers/settings";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { required } from "../../../helpers/required";
import { jsonEngine } from "../../../helpers/json-engine";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function basicAnkiNote(
  noteId: number,
  mod: number,
  front = "Q",
  back = "A",
  tags: string[] = [],
): AnkiNoteInfo {
  return {
    cards: [7],
    fields: {
      Back: { value: `<p>${back}</p>` },
      Front: { value: `<p>${front}</p>` },
    },
    mod,
    modelName: "Basic",
    noteId,
    tags,
  };
}

function formBlock(front: string, back: string, id: number | null): string {
  const lines = [
    "```note-form",
    "{",
    `"front": "${front}",`,
    `"back": "${back}",`,
    `"tags": "math"${id === null ? "" : ","}`,
  ];
  if (id !== null) {
    lines.push(`"id": ${id}`);
  }
  lines.push("}", "```");
  return lines.join("\n");
}

interface RecordedRequest {
  action: string;
  params: Record<string, unknown>;
}

let recordedRequests: RecordedRequest[];

function respondWithDecks(decks: Record<string, AnkiNoteInfo[]>): void {
  const deckOfCard = (cardId: number): string | undefined =>
    Object.entries(decks).find(([, notes]) =>
      notes.some((note) => note.cards?.includes(cardId)),
    )?.[0];
  recordedRequests = [];
  AnkiConnectMock.setResponder((request) => {
    recordedRequests.push({
      action: request.action,
      params: request.params as Record<string, unknown>,
    });
    if (request.action === "findNotes") {
      const params = request.params as Record<string, unknown>;
      const query = params["query"] as string;
      const deckName = Object.keys(decks).find((name) =>
        query.includes(`"${name}"`),
      );
      const notes =
        (deckName === undefined ? undefined : decks[deckName]) ?? [];
      return { result: notes.map((note) => note.noteId), error: null };
    }
    if (request.action === "notesInfo") {
      const params = request.params as Record<string, unknown>;
      const ids = params["notes"] as number[];
      const all = Object.values(decks).flat();
      return {
        result: all.filter((note) => ids.includes(note.noteId)),
        error: null,
      };
    }
    if (request.action === "cardsInfo") {
      const params = request.params as Record<string, unknown>;
      const ids = params["cards"] as number[];
      return {
        result: ids.map((cardId) => ({
          cardId,
          deckName: deckOfCard(cardId) ?? "",
        })),
        error: null,
      };
    }
    if (request.action === "deckNames") {
      return { result: Object.keys(decks), error: null };
    }
    return { result: null, error: null };
  });
}

function vaultWith(files: Record<string, string>): ObsidianVault {
  const app = App.createConfigured__({ files });
  return app.vault as unknown as ObsidianVault;
}

async function snapshotSettings(
  deckName: string,
  synced: Record<number, { back: string; front: string; mod: number }>,
): Promise<ISettings> {
  const noteLifecycle: ISettings["noteLifecycle"] = {};
  for (const [id, record] of Object.entries(synced)) {
    const noteId = Number(id);
    noteLifecycle[noteId] = syncedCleanRecord(record.mod, "pending", 0);
  }
  const settings = createSettings({
    deckImportSnapshots: {
      [deckName]: {
        deckName,
        fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
        importedAt: 0,
      },
    },
    noteLifecycle,
  });
  await Promise.all(
    Object.entries(synced).map(async ([id, record]) => {
      required(noteLifecycle[Number(id)], "record").lastHash =
        await computeContentHash(record.front, record.back, "math", "Basic");
    }),
  );
  return settings;
}

const mutatingActions = [
  "addNotes",
  "changeDeck",
  "createDeck",
  "deleteNotes",
  "storeMediaFile",
  "updateNoteFields",
];

function mutatingRequests(): string[] {
  return recordedRequests
    .flatMap(
      (request) =>
        (request.params["actions"] as RecordedRequest[] | undefined) ?? [],
    )
    .map((action) => action.action)
    .concat(recordedRequests.map((request) => request.action))
    .filter((action) => mutatingActions.includes(action));
}

describe("planSync", () => {
  test("given an enrollment, a push and an import when planned then nothing is written", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-101.md": `${formBlock("Mine", "A", 101)}\n`,
      "Languages/Q-102.md": `${formBlock("Q", "A", 102)}\n`,
    });
    const settings = await snapshotSettings("Languages", {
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
    expect(plan.decks[0]?.report).toMatchObject({ pushed: 1, refreshed: 1 });
    expect(
      plan.decks[0]?.importRequest?.notes.map((note) => note.noteId),
    ).toEqual([102]);
  });

  test("given a filled block and an Anki-deleted note when planned then both operations are listed", async () => {
    // given
    const vault = vaultWith({
      "Languages/Q-104.md": `${formBlock("Q", "A", 104)}\n`,
      "Languages/Q-105.md": `${formBlock("Q105", "A105", null)}\n`,
    });
    const settings = createSettings({
      deckImportSnapshots: {
        Languages: {
          deckName: "Languages",
          fieldMappings: { Basic: { Back: "Back", Front: "Front" } },
          importedAt: 0,
        },
      },
      noteLifecycle: {
        104: syncedCleanRecord(
          100,
          await computeContentHash("Q", "A", "math", "Basic"),
          0,
        ),
        105: syncedCleanRecord(
          100,
          await computeContentHash("Q105", "A105", "math", "Basic"),
          0,
        ),
      },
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
    const plannedSettings = await snapshotSettings("Languages", {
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
      new Anki(),
      plannedVault,
      plannedSettings,
      jsonEngine,
      plan,
    );

    // then
    const directVault = vaultWith(files);
    const directSettings = await snapshotSettings("Languages", {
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
    expect(plannedSettings.noteLifecycle[102]?.lastMod).toBe(200);
    expect(directSettings.noteLifecycle[102]?.lastMod).toBe(200);
  });
});
