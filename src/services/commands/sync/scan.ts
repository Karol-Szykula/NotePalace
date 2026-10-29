import type { TFile } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import {
  classifyVaultBlock,
  resolveDeletedFile,
  syncedCleanRecord,
  transitionNoteLifecycle,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle";
import { syncActFor, syncDecisionFor } from "src/services/notes/decision-table";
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
  ledger: Record<number, NoteLifecycleRecord>;
  pushes: PushedNote[];
  untrackedMedia: number[];
}

export type PresentStep =
  "awaitingImport" | "conflict" | "importDisabled" | "push" | "upToDate";

export interface PlannedEnrollment {
  noteId: number;
  record: NoteLifecycleRecord;
}

export async function enrollmentFor(
  context: SyncContext,
  note: AnkiNoteInfo,
  block: YamlNote,
): Promise<NoteLifecycleRecord> {
  const pack = await context.packFor(note.modelName ?? "Unknown");
  const deck = note.deckName ?? "";
  return syncedCleanRecord({
    deck,
    hash: await syncedContentHash(note, pack?.mapping ?? {}, block),
    mediaHash: await agreedMediaHash(context, note, deck),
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
  return await mediaSidesOf(context, noteMediaNames(note), deck);
}

async function mediaSidesOf(
  context: SyncScope,
  names: readonly string[],
  deck: string,
): Promise<MediaSides | undefined> {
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
): "RESURRECT" | "PURGE" {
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
  const blockDeck = deckForPath(file.path, context.settings.rootFolder);
  const media = isMediaTracked(record)
    ? await mediaSides(context, note, blockDeck)
    : undefined;
  if (isMediaTracked(record) && media === undefined) {
    context.untrackedMedia.push(note.noteId);
  }
  const status = await classifyVaultBlock(block, note, record, {
    decks: { anki: note.deckName ?? blockDeck, vault: blockDeck },
    media,
  });
  if (status === "synced.clean") {
    return "upToDate";
  }
  const row = syncDecisionFor(status);
  const act = syncActFor(status);
  transitionNoteLifecycle(status, act);
  if (row.kind === "conflict") {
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
