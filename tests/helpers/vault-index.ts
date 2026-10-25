import type {
  InvalidVaultFile,
  VaultNoteEntry,
  VaultNoteIndex,
  VaultScan,
} from "src/services/vault/vault";

type IndexValue = string | string[] | VaultNoteEntry;

function noteEntry(value: IndexValue): VaultNoteEntry {
  if (typeof value === "string") {
    return { occurrences: 1, paths: [value] };
  }
  if (Array.isArray(value)) {
    return { occurrences: value.length, paths: value };
  }
  return value;
}

export function vaultIndex(
  entries: Record<number, IndexValue> = {},
): VaultNoteIndex {
  return new Map(
    Object.entries(entries).map(([noteId, value]) => [
      Number(noteId),
      noteEntry(value),
    ]),
  );
}

export function vaultScan(
  entries: Record<number, IndexValue> = {},
  invalidFiles: InvalidVaultFile[] = [],
  invalidIds: Record<number, IndexValue> = {},
): VaultScan {
  return {
    ignored: vaultIndex(),
    invalidFiles,
    invalidIndex: vaultIndex(invalidIds),
    tracked: vaultIndex(entries),
  };
}
