import type { NoteLifecycleStatus } from "./lifecycle-statuses";

export interface NoteLifecycleRecord {
  deletedAt?: number;
  lastHash: string;
  lastMod: number;
  status: NoteLifecycleStatus;
  updatedAt: number;
  v: number;
}

const noteLifecycleRecordVersion = 1;

export function syncedCleanRecord(
  lastMod: number,
  lastHash: string,
  updatedAt: number = Date.now(),
): NoteLifecycleRecord {
  return {
    lastHash,
    lastMod,
    status: "synced.clean",
    updatedAt,
    v: noteLifecycleRecordVersion,
  };
}

export function recordImportedHashes(
  records: Record<number, NoteLifecycleRecord>,
  syncedNotes: Record<number, number>,
  syncedHashes: Record<number, string>,
  updatedAt: number,
): void {
  for (const [id, lastMod] of Object.entries(syncedNotes)) {
    const noteId = Number(id);
    records[noteId] = syncedCleanRecord(
      lastMod,
      syncedHashes[noteId] ?? "",
      updatedAt,
    );
  }
}
