import type { NoteLifecycleStatus } from "src/services/notes/lifecycle";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
} from "src/services/vault/vault";

export interface ExportReport {
  changedSincePreview: number;
  created: number;
  duplicated: number;
  duplicates: DuplicateNoteId[];
  enrolled: number;
  forced: number;
  invalid: number;
  invalidFiles: InvalidVaultFile[];
  mediaFiles: number;
  skipped: number;
  skippedConflicts: number;
  skippedDeleted: number;
  skippedForSync: number;
  skippedModelMismatch: number;
  skippedUnmapped: number;
  skippedUnreadable: number;
  unchanged: number;
  updated: number;
}

export type ExportScope =
  { deckName: string; kind: "deck" } | { kind: "path"; path: string };

export interface ExecuteExportRequest {
  decisions?: Record<number, boolean>;
  forcedNoteIds?: number[];
  ignoredDirectories: string;
  onProgress?: (processed: number, total: number) => void;
  previewStatuses: Record<number, NoteLifecycleStatus> | undefined;
  scope: ExportScope;
}
