import type { TFile, Vault } from "obsidian";
import type { DeckImportSnapshot, ISettings } from "src/conf/settings";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { Anki } from "src/services/anki/anki";
import { fetchNotesByIds, withDeckNames } from "src/services/anki/read";
import { mediaNameAllocator } from "src/services/commands/push";
import { applySync } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { planNoteDeletion } from "src/services/commands/sync/deletions";
import { planNote } from "src/services/commands/sync/plan-deck";
import type { SyncReport } from "src/services/commands/sync/report";
import type { SyncScope } from "src/services/commands/sync/scope";
import { deckNameIndex, sanitizeDeckName } from "src/services/vault/paths";
import { collectVaultNoteIndex, deckForPath } from "src/services/vault/vault";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export interface NoteSyncRequest {
  anki: Anki;
  file: TFile;
  noteId: number | undefined;
  settings: ISettings;
  vault: Vault;
  yaml?: YamlEngine;
}

interface NoteSyncContext {
  anki: Anki;
  file: TFile;
  settings: ISettings;
  vault: Vault;
  yaml: YamlEngine;
}

export type NoteSyncResult =
  | { kind: "deleted"; report: SyncReport }
  | { kind: "not-linked" }
  | { kind: "synced"; report: SyncReport }
  | { kind: "untracked" };

async function createScope(context: NoteSyncContext): Promise<SyncScope> {
  const [deckNames, index] = await Promise.all([
    context.anki.getDeckNames(),
    collectVaultNoteIndex(context.vault),
  ]);
  return {
    anki: context.anki,
    deckIndex: deckNameIndex(deckNames),
    index,
    mediaAllocator: mediaNameAllocator(),
    settings: context.settings,
    vault: context.vault,
    yaml: context.yaml,
  };
}

function snapshotForDeck(
  settings: ISettings,
  deckName: string,
): DeckImportSnapshot | undefined {
  const wanted = sanitizeDeckName(deckName);
  return Object.values(settings.deckImportSnapshots).find(
    (snapshot) => sanitizeDeckName(snapshot.deckName) === wanted,
  );
}

async function noteWithDeck(
  anki: Anki,
  noteId: number,
): Promise<AnkiNoteInfo | undefined> {
  const [note] = await fetchNotesByIds(anki, [noteId]);
  if (note === undefined) {
    return undefined;
  }
  const [named] = await withDeckNames(anki, [note]);
  return named ?? note;
}

async function deletedNoteResult(
  context: NoteSyncContext,
  noteId: number,
): Promise<NoteSyncResult> {
  const scope = await createScope(context);
  const deletion = await planNoteDeletion(scope, noteId);
  if (deletion === null) {
    return { kind: "not-linked" };
  }
  const report: SyncReport = {
    decks: [],
    deleted: 0,
    enrolled: 0,
    purgedRecords: 1,
  };
  const plan: SyncPlan = {
    blockIdFills: [],
    decks: [],
    deletions: [deletion],
    enrollments: [],
    forgets: [],
    report,
  };
  return { kind: "deleted", report: await applySync(scope, plan) };
}

async function presentNoteResult(
  context: NoteSyncContext,
  note: AnkiNoteInfo,
): Promise<NoteSyncResult> {
  const snapshot = snapshotForDeck(
    context.settings,
    note.deckName ?? deckForPath(context.file.path),
  );
  if (snapshot === undefined) {
    return { kind: "untracked" };
  }
  const scope = await createScope(context);
  const notePlan = await planNote(scope, snapshot, note);
  const report: SyncReport = {
    decks: [notePlan.planned.report],
    deleted: 0,
    enrolled: notePlan.enrollments.length,
    purgedRecords: notePlan.purged,
  };
  const plan: SyncPlan = {
    blockIdFills: [],
    decks: [notePlan.planned],
    deletions: [],
    enrollments: notePlan.enrollments,
    forgets: notePlan.forgets,
    report,
  };
  return { kind: "synced", report: await applySync(scope, plan) };
}

export async function syncNote(
  request: NoteSyncRequest,
): Promise<NoteSyncResult> {
  if (request.noteId === undefined) {
    return { kind: "not-linked" };
  }
  const context: NoteSyncContext = {
    anki: request.anki,
    file: request.file,
    settings: request.settings,
    vault: request.vault,
    yaml: request.yaml ?? obsidianYamlEngine,
  };
  const note = await noteWithDeck(context.anki, request.noteId);
  return note === undefined
    ? await deletedNoteResult(context, request.noteId)
    : await presentNoteResult(context, note);
}
