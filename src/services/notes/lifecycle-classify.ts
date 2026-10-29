import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { NoteFormData } from "src/entities/note-form-data";
import { blockContentHash } from "./content-hash";
import type { NoteLifecycleRecord } from "./lifecycle-records";
import type { NoteLifecycleStatus } from "./lifecycle-statuses";

interface LifecycleSides {
  readonly anki?: string | undefined;
  readonly vault?: string | undefined;
}

export interface LifecycleInputs {
  anki?: AnkiNoteInfo | undefined;
  block?: { id: number | undefined; hash?: string } | undefined;
  decks?: LifecycleSides | undefined;
  media?: LifecycleSides | undefined;
  record?: NoteLifecycleRecord | undefined;
}

export interface BlockSides {
  decks?: LifecycleSides | undefined;
  media?: LifecycleSides | undefined;
}

export async function classifyVaultBlock(
  block: NoteFormData,
  anki: AnkiNoteInfo | undefined,
  record: NoteLifecycleRecord | undefined,
  sides: BlockSides = {},
): Promise<NoteLifecycleStatus> {
  const hash = await blockContentHash(block);
  return classifyNoteLifecycle({
    anki,
    block: { hash, id: block.id },
    decks: sides.decks,
    media: sides.media,
    record,
  });
}

export function classifyNoteLifecycle(
  inputs: LifecycleInputs,
): NoteLifecycleStatus {
  const { anki, block, record } = inputs;
  if (anki === undefined) {
    return classifyWithoutAnki(block, record);
  }
  if (block === undefined) {
    return record === undefined
      ? "ankiOnly.neverImported"
      : "ankiOnly.fileDeleted";
  }
  if (record === undefined) {
    return "linked.unenrolled";
  }
  const deck = changedSides(inputs.decks, record.lastDeck);
  const media = changedSides(inputs.media, record.lastMediaHash);
  return syncStatus(
    block.hash !== record.lastHash || deck.vault || media.vault,
    (anki.mod ?? 0) > record.lastMod || deck.anki || media.anki,
  );
}

function changedSides(
  sides: LifecycleSides | undefined,
  baseline: string,
): { anki: boolean; vault: boolean } {
  if (
    baseline === "" ||
    sides?.anki === undefined ||
    sides.vault === undefined ||
    sides.anki === sides.vault
  ) {
    return { anki: false, vault: false };
  }
  return {
    anki: sides.anki !== baseline,
    vault: sides.vault !== baseline,
  };
}

function classifyWithoutAnki(
  block: LifecycleInputs["block"],
  record: NoteLifecycleRecord | undefined,
): NoteLifecycleStatus {
  if (block === undefined) {
    if (record === undefined) {
      throw new Error(
        "Nothing to classify: no anki note, vault block or record",
      );
    }
    return "orphaned";
  }
  if (record === undefined) {
    return block.id === undefined
      ? "vaultOnly.unexported"
      : "vaultOnly.unenrolled";
  }
  return "vaultOnly.ankiDeleted";
}

function syncStatus(
  vaultDirty: boolean,
  ankiDirty: boolean,
): NoteLifecycleStatus {
  if (vaultDirty && ankiDirty) {
    return "synced.diverged";
  }
  if (ankiDirty) {
    return "synced.ankiNewer";
  }
  if (vaultDirty) {
    return "synced.vaultNewer";
  }
  return "synced.clean";
}

export function resolveDeletedFile(
  ankiMod: number | undefined,
  deletedAt: number | undefined,
): "RESURRECT" | "PURGE" {
  if (deletedAt === undefined) {
    return "PURGE";
  }
  return (ankiMod ?? 0) * 1000 > deletedAt ? "RESURRECT" : "PURGE";
}
