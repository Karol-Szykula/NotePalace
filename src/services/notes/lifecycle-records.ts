import type { NoteLifecycleStatus } from "./lifecycle-statuses";

export const noteLifecycleRecordVersion = 2;

export interface NoteLifecycleRecord {
  deletedAt?: number;
  lastDeck: string;
  lastHash: string;
  lastMediaHash: string;
  lastMod: number;
  status: NoteLifecycleStatus;
  updatedAt: number;
  v: number;
}

export interface SyncedBaseline {
  deck: string;
  hash: string;
  mediaHash: string;
  mod: number;
  updatedAt?: number;
}

/**
 * The four values a sync agreed on. A record without the deck or the media
 * hash cannot tell a later move or a replaced file from an untouched note, so
 * every field is required and called out at the construction site.
 */
export function syncedCleanRecord(
  baseline: SyncedBaseline,
): NoteLifecycleRecord {
  return {
    lastDeck: baseline.deck,
    lastHash: baseline.hash,
    lastMediaHash: baseline.mediaHash,
    lastMod: baseline.mod,
    status: "synced.clean",
    updatedAt: baseline.updatedAt ?? Date.now(),
    v: noteLifecycleRecordVersion,
  };
}
