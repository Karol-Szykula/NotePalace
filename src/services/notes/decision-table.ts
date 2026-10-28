import { resolveMessage, type MessageKey } from "src/i18n/messages";
import {
  NOTE_LIFECYCLE_STATUSES,
  type NoteLifecycleEvent,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";

export const OUT_OF_SCOPE = "OUT_OF_SCOPE";

export type SyncDecisionAct = NoteLifecycleEvent | typeof OUT_OF_SCOPE;

export type OutcomeKind =
  "conflict" | "create" | "missing" | "quiet" | "skip" | "overwrite";

export type ResponsibleComponent =
  | "create-from-anki"
  | "create-in-anki"
  | "bidirectional-sync"
  | "enroll-in-anki"
  | "cleanup-vault";

export interface SyncDecisionRow {
  readonly act: SyncDecisionAct;
  readonly forcedAct?: SyncDecisionAct;
  readonly forcedOutcomeKey?: MessageKey;
  readonly kind: OutcomeKind;
  readonly rationaleKey: MessageKey;
  readonly responsibleComponent: ResponsibleComponent;
}

const decisions: Record<NoteLifecycleStatus, SyncDecisionRow> = {
  "ankiOnly.neverImported": {
    act: "IMPORT",
    kind: "create",
    rationaleKey: "decision.ankiOnly.neverImported.sync.rationale",
    responsibleComponent: "create-from-anki",
  },
  "ankiOnly.fileDeleted": {
    act: "RESURRECT",
    kind: "missing",
    rationaleKey: "decision.ankiOnly.fileDeleted.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  "synced.clean": {
    act: "CHECK",
    kind: "quiet",
    rationaleKey: "decision.synced.clean.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  "synced.ankiNewer": {
    act: "PULL",
    kind: "overwrite",
    rationaleKey: "decision.synced.ankiNewer.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  "synced.vaultNewer": {
    act: "PUSH",
    kind: "overwrite",
    rationaleKey: "decision.synced.vaultNewer.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  "synced.diverged": {
    act: "SKIP",
    kind: "conflict",
    rationaleKey: "decision.synced.diverged.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  "linked.unenrolled": {
    act: "ENROLL",
    kind: "quiet",
    rationaleKey: "decision.linked.unenrolled.sync.rationale",
    responsibleComponent: "enroll-in-anki",
  },
  "vaultOnly.unexported": {
    act: "EXPORT",
    kind: "create",
    rationaleKey: "decision.vaultOnly.unexported.sync.rationale",
    responsibleComponent: "create-in-anki",
  },
  "vaultOnly.unenrolled": {
    act: "ENROLL",
    kind: "quiet",
    rationaleKey: "decision.vaultOnly.unenrolled.sync.rationale",
    responsibleComponent: "enroll-in-anki",
  },
  "vaultOnly.ankiDeleted": {
    act: "DELETE_FILE",
    kind: "conflict",
    rationaleKey: "decision.vaultOnly.ankiDeleted.sync.rationale",
    responsibleComponent: "bidirectional-sync",
  },
  orphaned: {
    act: OUT_OF_SCOPE,
    kind: "missing",
    rationaleKey: "decision.orphaned.sync.rationale",
    responsibleComponent: "cleanup-vault",
  },
};

export function isInScope(act: SyncDecisionAct): act is NoteLifecycleEvent {
  return act !== OUT_OF_SCOPE;
}

export function syncDecisionFor(status: NoteLifecycleStatus): SyncDecisionRow {
  return decisions[status];
}

export function syncActFor(status: NoteLifecycleStatus): NoteLifecycleEvent {
  const act = syncDecisionFor(status).act;
  if (!isInScope(act)) {
    throw new Error(`Sync cannot handle ${status}`);
  }
  return act;
}

function actCell(row: SyncDecisionRow): string {
  return row.act === OUT_OF_SCOPE ? "—" : row.act;
}

export function syncDecisionTableMarkdown(): string {
  const header = [
    "| State | Action | Outcome | Component | Why |",
    "|-------|--------|---------|-----------|-----|",
  ];
  const rows = NOTE_LIFECYCLE_STATUSES.map((status) => {
    const row = decisions[status];
    const why = resolveMessage("en", row.rationaleKey);
    return `| \`${status}\` | ${actCell(row)} | ${row.kind} | ${row.responsibleComponent} | ${why} |`;
  });
  return [...header, ...rows].join("\n");
}

export function syncDecisionTableMermaid(): string {
  const lines = ["flowchart LR", "  command[Sync]"];
  NOTE_LIFECYCLE_STATUSES.forEach((status, index) => {
    const row = decisions[status];
    lines.push(`  status${String(index)}["${status}"]`);
    lines.push(
      `  command --> status${String(index)} -->|"${actCell(row)}"| outcome${String(index)}["${row.kind}"]`,
    );
  });
  return lines.join("\n");
}
