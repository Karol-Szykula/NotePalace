import type { TFile } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { DeckImportSnapshot } from "src/conf/settings";
import {
  classifyVaultBlock,
  resolveDeletedFile,
  syncedCleanRecord,
  transitionNoteLifecycle,
  type NoteLifecycleEvent,
  type NoteLifecycleRecord,
} from "src/services/notes/lifecycle";
import { syncActFor } from "src/services/notes/decision-table";
import {
  buildPushedNote,
  newestSide,
  type PushedNote,
  type SyncSide,
} from "src/services/commands/push";
import { deckForPath } from "src/services/vault/vault";
import { resolveDeckName } from "src/services/vault/paths";
import { syncedContentHash } from "src/services/notes/content-hash";
import type { NotePack } from "src/services/notes/packs";
import type { YamlNote } from "src/services/notes/document";
import type { SyncDeckReport } from "src/services/commands/sync/report";
import type { SyncScope } from "src/services/commands/sync/scope";

export type { SyncScope };

export interface SyncContext extends SyncScope {
  ledger: Record<number, NoteLifecycleRecord>;
  pushes: PushedNote[];
}

export type PresentStep = "import" | "push" | "upToDate";

export interface PlannedEnrollment {
  noteId: number;
  record: NoteLifecycleRecord;
}

function isVaultNewer(
  note: AnkiNoteInfo,
  file: TFile,
  act: NoteLifecycleEvent,
): boolean {
  const winner: SyncSide = newestSide(note, file);
  return act === "RESOLVE_NEWEST" && winner === "vault";
}

export async function enrollmentFor(
  snapshot: DeckImportSnapshot,
  note: AnkiNoteInfo,
  block: YamlNote,
): Promise<NoteLifecycleRecord> {
  const mapping = snapshot.fieldMappings[note.modelName ?? "Unknown"] ?? {};
  return syncedCleanRecord(
    note.mod ?? 0,
    await syncedContentHash(note, mapping, block),
    Date.now(),
  );
}

export function decideMissingFile(
  note: AnkiNoteInfo,
  record: NoteLifecycleRecord | undefined,
): "RESURRECT" | "PURGE" {
  return resolveDeletedFile(note.mod, record?.deletedAt);
}

function shouldPush(
  note: AnkiNoteInfo,
  file: TFile,
  act: NoteLifecycleEvent,
): boolean {
  return act === "PUSH" || isVaultNewer(note, file, act);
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
  const status = await classifyVaultBlock(block, note, record);
  if (status === "synced.clean") {
    return "upToDate";
  }
  const act = syncActFor(status);
  transitionNoteLifecycle(status, act);
  return shouldPush(note, file, act)
    ? pushStep(context, note, block, file, pack)
    : "import";
}

export function collectStep(
  counts: SyncDeckReport,
  eligible: AnkiNoteInfo[],
  decisions: Record<number, boolean>,
  note: AnkiNoteInfo,
  step: PresentStep,
): void {
  if (step === "upToDate") {
    counts.upToDate += 1;
  } else if (step === "import") {
    eligible.push(note);
    decisions[note.noteId] = true;
  }
}
