import type { TFile, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { Anki } from "src/services/anki/anki";
import { fetchNotesByIds, withDeckNames } from "src/services/anki/read";
import { applySync } from "src/services/commands/sync/apply";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { planNoteDeletion } from "src/services/commands/sync/deletions";
import { planNote } from "src/services/commands/sync/decks";
import type { SyncReport } from "src/services/commands/sync/report";
import {
  createSyncScope,
  type SyncScope,
} from "src/services/commands/sync/scope";
import { resolveDeckName } from "src/services/vault/paths";
import { deckForPath, duplicateNoteForId } from "src/services/vault/vault";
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
  | { kind: "duplicated"; paths: string[] }
  | { kind: "invalid"; paths: string[] }
  | { kind: "not-linked" }
  | { kind: "synced"; report: SyncReport }
  | { kind: "untracked" };

function scopeFor(context: NoteSyncContext): Promise<SyncScope> {
  return createSyncScope({
    anki: context.anki,
    settings: context.settings,
    vault: context.vault,
    yaml: context.yaml,
  });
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

function skippedNoteResult(
  scope: SyncScope,
  noteId: number,
): NoteSyncResult | null {
  const invalid = scope.scan.invalidIndex.get(noteId);
  if (invalid !== undefined) {
    return { kind: "invalid", paths: invalid.paths };
  }
  const duplicate = duplicateNoteForId(scope.scan.tracked, noteId);
  return duplicate === undefined
    ? null
    : { kind: "duplicated", paths: duplicate.paths };
}

async function deletedNoteResult(
  context: NoteSyncContext,
  noteId: number,
): Promise<NoteSyncResult> {
  const scope = await scopeFor(context);
  const skipped = skippedNoteResult(scope, noteId);
  if (skipped !== null) {
    return skipped;
  }
  const deletion = await planNoteDeletion(scope, noteId);
  if (deletion === null) {
    return { kind: "not-linked" };
  }
  const report: SyncReport = {
    decks: [],
    deleted: 0,
    duplicated: 0,
    duplicates: [],
    enrolled: 0,
    invalid: 0,
    invalidFiles: [],
    outsideRoot: scope.scan.outsideRoot.size,
    purgedRecords: 1,
  };
  const plan: SyncPlan = {
    blockIdFills: [],
    decks: [],
    deletions: [deletion],
    enrollments: [],
    forgets: [],
    imports: [],
    report,
    untrackedMedia: [],
  };
  return { kind: "deleted", report: await applySync(scope, plan) };
}

async function presentNoteResult(
  context: NoteSyncContext,
  note: AnkiNoteInfo,
): Promise<NoteSyncResult> {
  const scope = await scopeFor(context);
  const skipped = skippedNoteResult(scope, note.noteId);
  if (skipped !== null) {
    return skipped;
  }
  const pack = await scope.packFor(note.modelName ?? "Unknown");
  if (pack === undefined) {
    return { kind: "untracked" };
  }
  const deckName = resolveDeckName(
    scope.deckIndex,
    deckForPath(context.file.path),
  );
  const notePlan = await planNote(scope, deckName, note);
  const report: SyncReport = {
    decks: [notePlan.planned.report],
    deleted: 0,
    duplicated: 0,
    duplicates: [],
    enrolled: notePlan.enrollments.length,
    invalid: 0,
    invalidFiles: [],
    outsideRoot: scope.scan.outsideRoot.size,
    purgedRecords: notePlan.purged,
  };
  const plan: SyncPlan = {
    blockIdFills: [],
    decks: [notePlan.planned],
    deletions: [],
    enrollments: notePlan.enrollments,
    forgets: notePlan.forgets,
    imports: [],
    report,
    untrackedMedia: notePlan.untrackedMedia,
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
