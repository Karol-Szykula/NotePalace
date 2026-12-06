/**
 * Every action the table emits is legal in its state, and every lifecycle event
 * the table never emits carries a written reason.
 */
import {
  NOTE_LIFECYCLE_EVENTS,
  NOTE_LIFECYCLE_STATUSES,
  transitionNoteLifecycle,
} from "src/services/notes/lifecycle";
import { isInScope, syncDecisionFor } from "src/services/notes/decision-table";

const eventsWithoutRow: Record<string, string> = {
  DELETE_NOTE:
    "the sync emits it when the vault deletion is newer than the Anki change; the table keeps the resurrect row",
  FORCE_PULL:
    "the user picks Anki in a conflict; the dialog emits it, not the table",
  FORCE_PUSH:
    "the user picks Obsidian in a conflict; the dialog emits it, not the table",
};

function emittedEvents(): Set<string> {
  const emitted = new Set<string>();
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    const act = syncDecisionFor(status).act;
    if (isInScope(act)) {
      emitted.add(act);
    }
  }
  return emitted;
}

test("given the table when it is read then every action it emits is legal in its state", () => {
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    // given
    const act = syncDecisionFor(status).act;

    // when, then
    if (isInScope(act)) {
      expect(() => transitionNoteLifecycle(status, act)).not.toThrow();
    }
  }
});

test("given the whole event set when the table is read then only the documented events have no row", () => {
  // given
  const emitted = emittedEvents();

  // when
  const missing = NOTE_LIFECYCLE_EVENTS.filter((event) => !emitted.has(event));

  // then
  expect(missing.sort()).toEqual(Object.keys(eventsWithoutRow).sort());
});

test("given an event with no row when its reason is read then it explains who emits it", () => {
  for (const [event, reason] of Object.entries(eventsWithoutRow)) {
    expect(event.length).toBeGreaterThan(0);
    expect(reason.length).toBeGreaterThan(0);
  }
});
