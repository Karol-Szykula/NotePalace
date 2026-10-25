import { t, type MessageKey } from "src/i18n";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
} from "src/services/vault/vault";

export function countPart(count: number, key: MessageKey): string | undefined {
  return count > 0 ? t(key, { count }) : undefined;
}

export function duplicatePart(
  duplicates: readonly DuplicateNoteId[],
): string | undefined {
  if (duplicates.length === 0) {
    return undefined;
  }
  return t("report.duplicated", {
    count: duplicates.length,
    details: duplicates.map(duplicateDetail).join("; "),
  });
}

function duplicateDetail(duplicate: DuplicateNoteId): string {
  return t("report.duplicateDetail", {
    id: duplicate.noteId,
    paths: duplicate.paths.join(", "),
  });
}

export function invalidPart(
  invalidFiles: readonly InvalidVaultFile[],
): string | undefined {
  if (invalidFiles.length === 0) {
    return undefined;
  }
  return t("report.invalidFiles", {
    count: invalidFiles.length,
    details: invalidFiles.map(invalidFileDetail).join("; "),
  });
}

function invalidFileDetail(file: InvalidVaultFile): string {
  return t("report.invalidFileDetail", {
    blocks: file.blocks,
    path: file.path,
  });
}

export function reportText(
  base: readonly string[],
  optional: readonly (string | undefined)[],
  suffix = "",
): string {
  const parts = [
    ...base,
    ...optional.filter((part): part is string => part !== undefined),
  ];
  return `${parts.join(", ")}${suffix}.`;
}
