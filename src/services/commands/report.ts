import { t, type MessageKey } from "src/i18n";
import type { DuplicateNoteId } from "src/services/vault/vault";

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
    paths: duplicatePaths(duplicate),
  });
}

function duplicatePaths(duplicate: DuplicateNoteId): string {
  if (duplicate.paths.length === 1 && duplicate.occurrences > 1) {
    return t("report.duplicateOccurrences", {
      count: duplicate.occurrences,
      path: duplicate.paths[0] ?? "",
    });
  }
  return duplicate.paths.join(", ");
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
