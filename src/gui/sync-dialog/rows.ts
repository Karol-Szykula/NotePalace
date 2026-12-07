import type { NoteDetailsData } from "@shared/components/NoteDetails";
import type { StatusChipProps } from "@shared/components/StatusChip";
import { ankiFieldNames } from "src/conf/constants";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import { t } from "src/i18n";
import { syncDecisionFor } from "src/services/notes/decision-table";
import type { PushedNote } from "src/services/commands/push";
import type { SyncPlan } from "src/services/commands/sync/contract";
import type { PlannedBlockedNote } from "src/services/commands/sync/scan";
import type { SyncRows } from "./components/SyncBody";

type ChipKey =
  | "conflict"
  | "enrollment"
  | "export"
  | "import"
  | "noPack"
  | "noteDeletion"
  | "push"
  | "vaultDeletion";

function chip(kind: StatusChipProps["kind"], key: ChipKey): StatusChipProps {
  return {
    kind,
    label: t(`syncDialog.chips.${key}.label`),
    tooltip: t(`syncDialog.chips.${key}.tooltip`),
  };
}

function noteRow(
  noteId: number,
  title: string,
  kind: StatusChipProps["kind"],
  key: ChipKey,
  details?: NoteDetailsData,
) {
  const row = {
    chip: chip(kind, key),
    id: `note-${noteId}`,
    kind: "note",
    title,
  } as const;
  return details === undefined ? row : { ...row, details };
}

function pushedRows(pushes: SyncPlan["pushes"]) {
  return pushes.map((pushed: PushedNote) =>
    noteRow(
      pushed.source.noteId,
      pushed.note.fields[ankiFieldNames.front] ?? pushed.file,
      "overwrite",
      "push",
    ),
  );
}

function conflictRows(
  conflicts: SyncPlan["conflicts"],
  decisions: ConflictDecisions,
) {
  return conflicts.map((conflict) => {
    const noteId = conflict.note.noteId;
    return {
      ...noteRow(noteId, conflict.block.front, "conflict", "conflict", {
        back: conflict.block.back,
        model: conflict.note.modelName ?? conflict.block.model,
        path: conflict.file,
        rationale: t(syncDecisionFor(conflict.status).rationaleKey),
        tags: conflict.block.tags,
      }),
      choice: { value: decisions[noteId] },
      noteId,
    };
  });
}

function exportRows(exports: SyncPlan["exports"]) {
  return exports.map((item) => ({
    chip: chip("create", "export"),
    id: `export-${item.file}`,
    kind: "note" as const,
    title: item.front,
  }));
}

function blockedRow(note: PlannedBlockedNote) {
  return {
    chip: chip("skip", "noPack"),
    id: "noteId" in note ? `note-${note.noteId}` : `export-${note.file}`,
    kind: "note" as const,
    title: note.front,
  };
}

function vaultDeletionRows(deletions: SyncPlan["vaultDeletions"]) {
  return deletions.flatMap((deletion) =>
    deletion.path === null
      ? []
      : [noteRow(deletion.noteId, deletion.path, "missing", "vaultDeletion")],
  );
}

function noteDeletionRows(noteDeletions: SyncPlan["noteDeletions"]) {
  return noteDeletions.map((deletion) =>
    noteRow(deletion.noteId, deletion.front, "missing", "noteDeletion"),
  );
}

export function rowsForPlan(
  plan: SyncPlan,
  decisions: ConflictDecisions = {},
): SyncRows {
  const rows: SyncRows = {};
  const imports = plan.imports.map((planned) =>
    noteRow(planned.noteId, planned.fields.front, "create", "import"),
  );
  const conflicts = conflictRows(plan.conflicts, decisions);
  const pushes = pushedRows(plan.pushes);
  const enrollments = plan.enrollments.map((enrollment) =>
    noteRow(enrollment.noteId, enrollment.front, "quiet", "enrollment"),
  );
  const deletions = [
    ...vaultDeletionRows(plan.vaultDeletions),
    ...noteDeletionRows(plan.noteDeletions),
  ];
  const exports = exportRows(plan.exports);
  const blockedGroups = plan.blockedModels.map((model) => ({
    count: model.count,
    id: model.modelName,
    kind: "group" as const,
    rows: model.notes.map(blockedRow),
    title: model.modelName,
  }));
  if (conflicts.length > 0) {
    rows.conflicts = conflicts;
  }
  if (imports.length > 0) {
    rows.newInVault = imports;
  }
  if (exports.length > 0) {
    rows.newInAnki = exports;
  }
  if (pushes.length > 0) {
    rows.updatesPushed = pushes;
  }
  if (enrollments.length > 0) {
    rows.enrolled = enrollments;
  }
  if (deletions.length > 0) {
    rows.deletions = deletions;
  }
  if (blockedGroups.length > 0) {
    rows.needsMapping = blockedGroups;
  }
  return rows;
}
