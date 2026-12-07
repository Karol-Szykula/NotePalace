import type { AnkiNoteInfo, AnkiNotePayload } from "src/entities/anki-note";
import type { ISettings } from "src/conf/settings";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import {
  AnkiConnectMock,
  type AnkiConnectRequest,
} from "../mocks/anki-connect";
import { createSettings } from "./settings";
import { required } from "./required";

export interface RecordedRequest {
  action: string;
  params: Record<string, unknown>;
}

interface SyncedNote {
  back: string;
  front: string;
  mod: number;
}

type SyncedNotes = Record<number, SyncedNote>;

let requests: RecordedRequest[] = [];
let nextNoteId = 900000;

export function recordedRequests(): readonly RecordedRequest[] {
  return requests;
}

export function exoticAnkiNote(
  noteId: number,
  front = "<p>Exotic question</p>",
): AnkiNoteInfo {
  return {
    cards: [7],
    fields: { Front: { value: front } },
    mod: 100,
    modelName: "Exotic",
    noteId,
    tags: [],
  };
}

export function basicAnkiNote(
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

export function formBlock(
  front: string,
  back: string,
  id: number | null,
  tags = "math",
): string {
  const lines = [
    "```note-form",
    "{",
    `"front": "${front}",`,
    `"back": "${back}",`,
    `"tags": "${tags}"${id === null ? "" : ","}`,
  ];
  if (id !== null) {
    lines.push(`"id": ${id}`);
  }
  lines.push("}", "```");
  return lines.join("\n");
}

function deckOfCard(
  decks: Record<string, AnkiNoteInfo[]>,
  cardId: number,
): string | undefined {
  return Object.entries(decks).find(([, notes]) =>
    notes.some((note) => note.cards?.includes(cardId)),
  )?.[0];
}

function queryValue(query: string, key: string): string | null {
  const match = new RegExp(`${key}:"((?:[^"\\\\]|\\\\.)*)"`).exec(query);
  return match === null
    ? null
    : (match[1] ?? "").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

function notesForQuery(
  decks: Record<string, AnkiNoteInfo[]>,
  query: string,
): AnkiNoteInfo[] {
  const deck = queryValue(query, "deck");
  const model = queryValue(query, "note");
  const entries = Object.entries(decks).filter(
    ([name]) => deck === null || name === deck || name.startsWith(`${deck}::`),
  );
  const notes = entries.flatMap(([, notes]) => notes);
  return model === null
    ? notes
    : notes.filter((note) => note.modelName === model);
}

function findNotesResponse(
  decks: Record<string, AnkiNoteInfo[]>,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const query = params["query"] as string;
  const notes = notesForQuery(decks, query);
  return { result: notes.map((note) => note.noteId), error: null };
}

function notesInfoResponse(
  decks: Record<string, AnkiNoteInfo[]>,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const ids = params["notes"] as number[];
  const all = Object.values(decks).flat();
  return {
    result: all.filter((note) => ids.includes(note.noteId)),
    error: null,
  };
}

function cardsInfoResponse(
  decks: Record<string, AnkiNoteInfo[]>,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const ids = params["cards"] as number[];
  return {
    result: ids.map((cardId) => ({
      cardId,
      deckName: deckOfCard(decks, cardId) ?? "",
    })),
    error: null,
  };
}

function deckNamesResponse(
  decks: Record<string, AnkiNoteInfo[]>,
): Record<string, unknown> {
  return { result: Object.keys(decks), error: null };
}

function modelNamesResponse(
  decks: Record<string, AnkiNoteInfo[]>,
): Record<string, unknown> {
  const names = Object.values(decks)
    .flat()
    .map((note) => note.modelName);
  return { result: [...new Set(names)], error: null };
}

function modelFieldNamesResponse(
  decks: Record<string, AnkiNoteInfo[]>,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const modelName = params["modelName"] as string;
  const note = Object.values(decks)
    .flat()
    .find((entry) => entry.modelName === modelName);
  return {
    result: note === undefined ? [] : Object.keys(note.fields),
    error: null,
  };
}

function addNotesResponse(
  decks: Record<string, AnkiNoteInfo[]>,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const payloads = params["notes"] as AnkiNotePayload[];
  const ids = payloads.map((payload) => {
    const noteId = nextNoteId;
    nextNoteId += 1;
    const fields: Record<string, { value: string }> = {};
    for (const [field, value] of Object.entries(payload.fields)) {
      fields[field] = { value };
    }
    const notes = decks[payload.deckName] ?? [];
    notes.push({
      deckName: payload.deckName,
      fields,
      modelName: payload.modelName,
      noteId,
      tags: payload.tags,
    });
    decks[payload.deckName] = notes;
    return noteId;
  });
  return { result: ids, error: null };
}

function respondToRequest(
  decks: Record<string, AnkiNoteInfo[]>,
  request: AnkiConnectRequest,
): Record<string, unknown> {
  switch (request.action) {
    case "addNotes":
      return addNotesResponse(decks, request.params);
    case "findNotes":
      return findNotesResponse(decks, request.params);
    case "notesInfo":
      return notesInfoResponse(decks, request.params);
    case "cardsInfo":
      return cardsInfoResponse(decks, request.params);
    case "deckNames":
      return deckNamesResponse(decks);
    case "modelNames":
      return modelNamesResponse(decks);
    case "modelFieldNames":
      return modelFieldNamesResponse(decks, request.params);
    default:
      return { result: null, error: null };
  }
}

export function respondWithDecks(
  decks: Record<string, AnkiNoteInfo[]>,
  media: Record<string, string> = {},
): void {
  requests = [];
  nextNoteId = 900000;
  AnkiConnectMock.setResponder((request) => {
    requests.push({ action: request.action, params: request.params });
    if (request.action === "retrieveMediaFile") {
      const filename = request.params["filename"] as string;
      return { error: null, result: media[filename] ?? null };
    }
    return respondToRequest(decks, request);
  });
}

function lifecycleRecords(synced: SyncedNotes): ISettings["noteLifecycle"] {
  const noteLifecycle: ISettings["noteLifecycle"] = {};
  for (const [id, record] of Object.entries(synced)) {
    noteLifecycle[Number(id)] = syncedCleanRecord({
      deck: "",
      hash: "pending",
      mediaHash: "",
      mod: record.mod,
      updatedAt: 0,
    });
  }
  return noteLifecycle;
}

async function hashSyncedNotes(
  noteLifecycle: ISettings["noteLifecycle"],
  synced: SyncedNotes,
): Promise<void> {
  for (const [id, record] of Object.entries(synced)) {
    required(noteLifecycle[Number(id)], "record").lastHash =
      await computeContentHash(record.front, record.back, "math", "Basic");
  }
}

export async function syncedSettings(synced: SyncedNotes): Promise<ISettings> {
  const noteLifecycle = lifecycleRecords(synced);
  const settings = createSettings({ noteLifecycle });
  await hashSyncedNotes(noteLifecycle, synced);
  return settings;
}

const mutatingActions = new Set([
  "addNotes",
  "changeDeck",
  "createDeck",
  "deleteDecks",
  "deleteNotes",
  "storeMediaFile",
  "updateNoteFields",
]);

export function mutatingRequests(): string[] {
  const nested = requests.flatMap(
    (request) =>
      (request.params["actions"] as RecordedRequest[] | undefined) ?? [],
  );
  return [...requests, ...nested]
    .map((request) => request.action)
    .filter((action) => mutatingActions.has(action));
}
