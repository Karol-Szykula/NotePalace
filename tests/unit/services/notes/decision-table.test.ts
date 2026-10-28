/**
 * The decision table is total: one row per lifecycle status, one action each,
 * and every in-scope action is legal in the state machine.
 */
import { readFileSync } from "fs";
import { resolveMessage } from "src/i18n/messages";
import {
  NOTE_LIFECYCLE_EVENTS,
  NOTE_LIFECYCLE_STATUSES,
  transitionNoteLifecycle,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import {
  isInScope,
  OUT_OF_SCOPE,
  syncActFor,
  syncDecisionFor,
  syncDecisionTableMarkdown,
  syncDecisionTableMermaid,
  type OutcomeKind,
  type ResponsibleComponent,
  type SyncDecisionAct,
} from "src/services/notes/decision-table";

const acts: ReadonlyArray<[NoteLifecycleStatus, SyncDecisionAct]> = [
  ["ankiOnly.neverImported", "IMPORT"],
  ["ankiOnly.fileDeleted", "RESURRECT"],
  ["synced.clean", "CHECK"],
  ["synced.ankiNewer", "PULL"],
  ["synced.vaultNewer", "PUSH"],
  ["synced.diverged", "SKIP"],
  ["linked.unenrolled", "ENROLL"],
  ["vaultOnly.unexported", "EXPORT"],
  ["vaultOnly.unenrolled", "ENROLL"],
  ["vaultOnly.ankiDeleted", "DELETE_FILE"],
  ["orphaned", OUT_OF_SCOPE],
];

const kinds: readonly OutcomeKind[] = [
  "conflict",
  "create",
  "missing",
  "overwrite",
  "quiet",
  "skip",
];

const responsibleComponents: readonly ResponsibleComponent[] = [
  "create-from-anki",
  "create-in-anki",
  "bidirectional-sync",
  "enroll-in-anki",
  "cleanup-vault",
];

test.each(acts)(
  "given the status %s when the table is read then it resolves to %s",
  (status, expected) => {
    expect(syncDecisionFor(status).act).toBe(expected);
  },
);

test("given every status when a row is read then it names a kind, a component and a rationale", () => {
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    const row = syncDecisionFor(status);
    expect(kinds).toContain(row.kind);
    expect(responsibleComponents).toContain(row.responsibleComponent);
    expect(resolveMessage("en", row.rationaleKey).length).toBeGreaterThan(0);
  }
});

test("given every status when its action is read then it is a lifecycle event or out of scope", () => {
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    const act = syncDecisionFor(status).act;
    const known =
      act === OUT_OF_SCOPE ||
      (NOTE_LIFECYCLE_EVENTS as readonly string[]).includes(act);
    expect(known).toBe(true);
  }
});

test("given a status with an in-scope action when the machine is asked then the action is legal there", () => {
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    const act = syncDecisionFor(status).act;
    if (isInScope(act)) {
      expect(() => transitionNoteLifecycle(status, act)).not.toThrow();
    }
  }
});

test("given the two conflict states when read then both are conflicts and neither is applied silently", () => {
  // given
  const conflicts = NOTE_LIFECYCLE_STATUSES.filter(
    (status) => syncDecisionFor(status).kind === "conflict",
  );

  // when
  const resolved = conflicts.map((status) => [
    status,
    syncDecisionFor(status).act,
  ]);

  // then
  expect(resolved).toEqual([
    ["synced.diverged", "SKIP"],
    ["vaultOnly.ankiDeleted", "DELETE_FILE"],
  ]);
});

test("given the orphaned status when its action is demanded then the sync refuses it", () => {
  expect(() => syncActFor("orphaned")).toThrow();
});

test("given a diverged note when its action is demanded then the sync leaves it for the user", () => {
  expect(syncActFor("synced.diverged")).toBe("SKIP");
});

test("given the generated state machine doc when read then it holds the decision table", () => {
  // given
  const doc = readFileSync("docs/state-machine.md", "utf8");

  // when
  const table = syncDecisionTableMarkdown();

  // then
  expect(doc).toContain(table);
});

test("given the generated state machine doc when read then it holds the decision graph", () => {
  // given
  const doc = readFileSync("docs/state-machine.md", "utf8");

  // when
  const graph = syncDecisionTableMermaid();

  // then
  expect(doc).toContain(graph);
});

test("given the decision table markdown when rendered then it has one row per status", () => {
  // when
  const table = syncDecisionTableMarkdown();

  // then
  const rows = table.split("\n").filter((line) => line.startsWith("| `"));
  expect(rows).toHaveLength(NOTE_LIFECYCLE_STATUSES.length);
});
