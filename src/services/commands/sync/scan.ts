import type { TFile } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import {
  classifyVaultBlock,
  resolveDeletedFile,
  syncedCleanRecord,
  transitionNoteLifecycle,
  type NoteLifecycleRecord,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import { syncActFor, syncDecisionFor } from "src/services/notes/decision-table";
import { plainText } from "src/services/notes/text";
import { buildPushedNote, type PushedNote } from "src/services/commands/push";
import { deckForPath } from "src/services/vault/vault";
import { resolveDeckName } from "src/services/vault/paths";
import { syncedContentHash } from "src/services/notes/content-hash";
import {
  combineMediaDigests,
  noteMediaNames,
} from "src/services/notes/media-hash";
import { ankiMediaDigests } from "src/services/anki/media";
import {
  deckAttachmentsFolder,
  vaultMediaDigests,
} from "src/services/vault/media";
import type { NotePack } from "src/services/notes/packs";
import type { YamlNote } from "src/services/notes/document";
import type { SyncDeckReport } from "src/services/commands/sync/report";
import type { SyncScope } from "src/services/commands/sync/scope";

export type { SyncScope };

export interface SyncContext extends SyncScope {
  conflicts: PlannedConflict[];
  ledger: Record<number, NoteLifecycleRecord>;
  pushes: PushedNote[];
  untrackedMedia: number[];
}

export type PresentStep =
  "awaitingImport" | "conflict" | "importDisabled" | "push" | "upToDate";

export interface PlannedEnrollment {
  front: string;
  noteId: number;
  path: string | null;
  record: NoteLifecycleRecord;
}

export interface PlannedBlockedModel {
  count: number;
  modelName: string;
  notes: PlannedBlockedNote[];
}

export type PlannedBlockedNote =
  { file: string; front: string } | { front: string; noteId: number };

export interface PlannedConflict {
  block: YamlNote;
  deckName: string;
  file: string;
  note: AnkiNoteInfo;
  status: NoteLifecycleStatus;
}

export function recordBlockedNote(
  blocked: Map<string, PlannedBlockedNote[]>,
  note: AnkiNoteInfo,
): void {
  const modelName = note.modelName ?? "Unknown";
  const notes = blocked.get(modelName) ?? [];
  notes.push({ front: noteFront(note), noteId: note.noteId });
  blocked.set(modelName, notes);
}

export function recordBlockedExport(
  blocked: Map<string, PlannedBlockedNote[]>,
  block: YamlNote,
  file: string,
): void {
  const notes = blocked.get(block.model) ?? [];
  notes.push({ file, front: block.front });
  blocked.set(block.model, notes);
}

export function noteFront(note: AnkiNoteInfo): string {
  for (const field of Object.values(note.fields)) {
    const text = plainText(field.value);
    if (text !== "") {
      return text;
    }
  }
  return `#${String(note.noteId)}`;
}

export function mergeBlockedModels(
  blocked: Map<string, PlannedBlockedNote[]>,
  models: readonly PlannedBlockedModel[],
): void {
  for (const model of models) {
    const notes = blocked.get(model.modelName) ?? [];
    notes.push(...model.notes);
    blocked.set(model.modelName, notes);
  }
}

function compareBlockedNotes(
  left: PlannedBlockedNote,
  right: PlannedBlockedNote,
): number {
  if ("noteId" in left && "noteId" in right) {
    return left.noteId - right.noteId;
  }
  if ("noteId" in left) {
    return -1;
  }
  if ("noteId" in right) {
    return 1;
  }
  return left.file.localeCompare(right.file);
}

export function blockedModelsFor(
  blocked: ReadonlyMap<string, readonly PlannedBlockedNote[]>,
): PlannedBlockedModel[] {
  return [...blocked.entries()]
    .map(([modelName, notes]) => ({
      count: notes.length,
      modelName,
      notes: [...notes].sort(compareBlockedNotes),
    }))
    .sort((left, right) => left.modelName.localeCompare(right.modelName));
}

export async function enrollmentFor(
  context: SyncContext,
  note: AnkiNoteInfo,
  block: YamlNote,
  blockDeck: string,
): Promise<NoteLifecycleRecord> {
  const pack = await context.packFor(note.modelName ?? "Unknown");
  return syncedCleanRecord({
    deck: blockDeck,
    hash: await syncedContentHash(note, pack?.mapping ?? {}, block),
    mediaHash: await agreedMediaHash(context, note, blockDeck),
    mod: note.mod ?? 0,
  });
}

interface MediaSides {
  readonly anki: string;
  readonly vault: string;
}

async function mediaSides(
  context: SyncScope,
  note: AnkiNoteInfo,
  deck: string,
): Promise<MediaSides | undefined> {
  const names = noteMediaNames(note);
  const vaultDigests = await vaultMediaDigests(
    {
      byName: context.mediaIndex,
      folder: deckAttachmentsFolder(deck),
      names,
      vault: context.vault,
    },
    context.mediaDigests.vault,
  );
  if (vaultDigests === null) {
    return undefined;
  }
  const ankiDigests = await ankiMediaDigests({
    anki: context.anki,
    digests: context.mediaDigests.anki,
    encoded: context.mediaCache,
    names,
  });
  if (ankiDigests === null) {
    return undefined;
  }
  return {
    anki: await combineMediaDigests(ankiDigests),
    vault: await combineMediaDigests(vaultDigests),
  };
}

async function agreedMediaHash(
  context: SyncScope,
  note: AnkiNoteInfo,
  deck: string,
): Promise<string> {
  const sides = await mediaSides(context, note, deck);
  if (sides === undefined || sides.anki !== sides.vault) {
    return "";
  }
  return sides.anki;
}

function isMediaTracked(
  record: NoteLifecycleRecord | undefined,
): record is NoteLifecycleRecord {
  return record !== undefined && record.lastMediaHash !== "";
}

export function decideMissingFile(
  note: AnkiNoteInfo,
  record: NoteLifecycleRecord | undefined,
): "RESURRECT" | "DELETE_NOTE" {
  return resolveDeletedFile(note.mod, record?.deletedAt);
}

async function pushStep(
  context: SyncContext,
  note: AnkiNoteInfo,
  block: YamlNote,
  file: TFile,
  pack: NotePack,
): Promise<PresentStep> {
  context.pushes.push(
    await buildPushedNote(
      context.vault,
      {
        block,
        deckName: resolveDeckName(context.deckIndex, deckForPath(file.path)),
        file,
      },
      pack,
      note,
      context.mediaAllocator,
    ),
  );
  return "push";
}

export async function stepForPresentNote(
  context: SyncContext,
  note: AnkiNoteInfo,
  block: YamlNote,
  file: TFile,
  pack: NotePack,
): Promise<PresentStep> {
  const record = context.ledger[note.noteId];
  const blockDeck = deckForPath(file.path, context.settings.deckName);
  const media = isMediaTracked(record)
    ? await mediaSides(context, note, blockDeck)
    : undefined;
  if (isMediaTracked(record) && media === undefined) {
    context.untrackedMedia.push(note.noteId);
  }
  const status = await classifyVaultBlock({
    anki: note,
    block,
    record,
    sides: {
      decks: { anki: note.deckName ?? blockDeck, vault: blockDeck },
      media,
    },
  });
  if (status === "synced.clean") {
    return "upToDate";
  }
  const row = syncDecisionFor(status);
  const act = syncActFor(status);
  transitionNoteLifecycle(status, act);
  if (row.kind === "conflict") {
    context.conflicts.push({
      block,
      deckName: blockDeck,
      file: file.path,
      note,
      status,
    });
    return "conflict";
  }
  if (act === "PUSH") {
    return pushStep(context, note, block, file, pack);
  }
  if (act === "IMPORT" && !context.settings.isImportNewNotesEnabled) {
    return "importDisabled";
  }
  return "awaitingImport";
}

export function collectStep(counts: SyncDeckReport, step: PresentStep): void {
  if (step === "upToDate") {
    counts.upToDate += 1;
  } else if (step === "conflict") {
    counts.conflicts += 1;
  } else if (step === "importDisabled") {
    counts.skippedImport += 1;
  } else if (step === "awaitingImport") {
    counts.awaitingImport += 1;
  }
}
