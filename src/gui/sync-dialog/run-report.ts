import type { MessageKey } from "src/i18n";
import { t } from "src/i18n";
import { pushedNoteTitle } from "src/services/commands/push-title";
import type { SyncApplied } from "src/services/commands/sync/apply";

type RunReportGroupId =
  | "created"
  | "deleted"
  | "enrolled"
  | "exported"
  | "forgotten"
  | "pulled"
  | "pushed";

interface RunReportNote {
  readonly id: string;
  readonly title: string;
}

export interface RunReportGroup {
  readonly id: RunReportGroupId;
  readonly notes: readonly RunReportNote[];
  readonly titleKey: MessageKey;
}

function note(noteId: number, title: string): RunReportNote {
  return { id: `note-${noteId}`, title };
}

function group(
  id: RunReportGroupId,
  titleKey: MessageKey,
  notes: readonly RunReportNote[],
): RunReportGroup | null {
  return notes.length === 0 ? null : { id, notes, titleKey };
}

export function runReportGroups(
  applied: SyncApplied,
): readonly RunReportGroup[] {
  const forgotten = applied.vaultDeletions
    .filter((deletion) => deletion.path === null)
    .map((deletion) =>
      note(deletion.noteId, t("syncDialog.noteId", { id: deletion.noteId })),
    );
  return [
    group(
      "created",
      "syncDialog.categories.newInVault",
      applied.imports.map((item) => note(item.noteId, item.fields.front)),
    ),
    group(
      "exported",
      "syncDialog.categories.newInAnki",
      applied.exports.map((item) => note(item.note.noteId, item.front)),
    ),
    group(
      "pushed",
      "syncDialog.categories.updatesPushed",
      applied.pushes.map((pushed) =>
        note(pushed.source.noteId, pushedNoteTitle(pushed)),
      ),
    ),
    group(
      "pulled",
      "syncDialog.categories.pulledFromAnki",
      applied.pulls.map((conflict) =>
        note(conflict.note.noteId, conflict.block.front),
      ),
    ),
    group(
      "enrolled",
      "syncDialog.categories.enrolled",
      applied.enrollments.map((enrollment) =>
        note(enrollment.noteId, enrollment.front),
      ),
    ),
    group("deleted", "syncDialog.categories.deletions", [
      ...applied.vaultDeletions
        .filter((deletion) => deletion.path !== null)
        .map((deletion) => note(deletion.noteId, deletion.path ?? "")),
      ...applied.noteDeletions.map((deletion) =>
        note(deletion.noteId, deletion.front),
      ),
    ]),
    group("forgotten", "syncDialog.categories.forgottenRecords", forgotten),
  ].filter((item): item is RunReportGroup => item !== null);
}

export function formatRunReport(groups: readonly RunReportGroup[]): string {
  return groups
    .map((group) =>
      [
        `${t(group.titleKey)} ${group.notes.length}`,
        ...group.notes.map((note) => `  ${note.title}`),
      ].join("\n"),
    )
    .join("\n\n");
}
