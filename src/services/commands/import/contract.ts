import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { FieldMapping } from "src/entities/field-mapping";
import type {
  NoteLifecycleRecord,
  NoteLifecycleStatus,
  NotePreviewStatus,
} from "src/services/notes/lifecycle";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
  VaultScan,
} from "src/services/vault/vault";

export interface ClassifiedNote {
  isDuplicated: boolean;
  isInvalid: boolean;
  isInVaultIndex: boolean;
  note: AnkiNoteInfo;
  previewStatus: NotePreviewStatus;
  status: NoteLifecycleStatus;
  vaultPath?: string | undefined;
}

export interface NoteSyncState {
  syncedMods: Record<number, number>;
}

function noteSyncRev(sync: NoteSyncState, noteId: number): number {
  return sync.syncedMods[noteId] ?? 0;
}

export function isNoteUpdatedSince(
  note: AnkiNoteInfo,
  sync: NoteSyncState,
): boolean {
  return (note.mod ?? 0) > noteSyncRev(sync, note.noteId);
}

export interface ExecuteImportRequest {
  ankiWinsNoteIds?: number[];
  decisions: Record<number, boolean>;
  deckName: string;
  fieldMappings: Record<string, FieldMapping>;
  freshNotes?: AnkiNoteInfo[];
  isCancelled?: () => boolean;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
  notes: AnkiNoteInfo[];
  onProgress?: (processed: number, total: number) => void;
  previewStatuses: Record<number, NoteLifecycleStatus> | undefined;
  targetFolder: string;
  vaultScan?: VaultScan | undefined;
}

export interface ImportRequestFields {
  ankiWinsNoteIds: number[];
  decisions: Record<number, boolean>;
  deckName: string;
  fieldMappings: Record<string, FieldMapping>;
  noteLifecycle: Record<number, NoteLifecycleRecord>;
  notes: AnkiNoteInfo[];
  targetFolder: string;
  vaultScan: VaultScan;
}

export function buildImportExecutionRequest(
  fields: ImportRequestFields,
): ExecuteImportRequest {
  return { ...fields, previewStatuses: undefined };
}

export interface ImportExecutionReport {
  cancelled: boolean;
  changedSincePreview: number;
  created: number;
  duplicated: number;
  duplicates: DuplicateNoteId[];
  folders: number;
  forced: number;
  invalid: number;
  invalidFiles: InvalidVaultFile[];
  mediaFiles: number;
  mediaNotImported: number;
  overwritten: number;
  skipped: number;
  skippedLeftToSync: number;
  skippedNewerInVault: number;
  skippedUnmapped: number;
  syncedHashes: Record<number, string>;
  syncedNotes: Record<number, number>;
  vanishedFromDeck: number;
}
