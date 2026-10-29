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
  combineMediaHash,
  noteMediaNames,
} from "src/services/notes/media-hash";
import { ankiMediaEntries } from "src/services/anki/media";
import {
  deckAttachmentsFolder,
  vaultMediaEntries,
} from "src/services/vault/media";
import type { NotePack } from "src/services/notes/packs";
import type { YamlNote } from "src/services/notes/document";
import type { SyncDeckReport } from "src/services/commands/sync/report";
import type { SyncScope } from "src/services/commands/sync/scope";

export type { SyncScope };

export interface SyncContext extends SyncScope {
  ledger: Record<number, NoteLifecycleRecord>;
  pushes: PushedNote[];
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

async function agreedMediaHash(
  context: SyncScope,
  note: AnkiNoteInfo,
  deck: string,
): Promise<string> {
  const names = noteMediaNames(note);
  const vaultEntries = await vaultMediaEntries(
    context.vault,
    deckAttachmentsFolder(deck),
    names,
    context.mediaIndex,
  );
  if (vaultEntries === null) {
    return "";
  }
  const ankiEntries = await ankiMediaEntries(
    context.anki,
    names,
    context.mediaCache,
  );
  if (ankiEntries === null) {
    return "";
  }
  const vaultHash = await combineMediaHash(vaultEntries);
  const ankiHash = await combineMediaHash(ankiEntries);
  return vaultHash === ankiHash ? vaultHash : "";
}

async function mediaSidesFor(
  context: SyncScope,
  note: AnkiNoteInfo,
  blockDeck: string,
): Promise<{ anki: string; vault: string } | undefined> {
  const names = noteMediaNames(note);
  if (names.length === 0) {
    return undefined;
  }
  const vaultEntries = await vaultMediaEntries(
    context.vault,
    deckAttachmentsFolder(blockDeck),
    names,
    context.mediaIndex,
  );
  if (vaultEntries === null) {
    return undefined;
  }
  const ankiEntries = await ankiMediaEntries(
    context.anki,
    names,
    context.mediaCache,
  );
  if (ankiEntries === null) {
    return undefined;
  }
  return {
    anki: await combineMediaHash(ankiEntries),
    vault: await combineMediaHash(vaultEntries),
  };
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
  const status = await classifyVaultBlock(block, note, record, {
    decks: { anki: note.deckName ?? blockDeck, vault: blockDeck },
    media: await mediaSidesFor(context, note, blockDeck),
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
