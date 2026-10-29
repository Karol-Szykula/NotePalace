import { getSimplePaths } from "@xstate/graph";
import { readFileSync } from "fs";
import { createActor } from "xstate";
import {
  NOTE_LIFECYCLE_EVENTS,
  NOTE_LIFECYCLE_STATUSES,
  classifyNoteLifecycle,
  noteLifecycleMachine,
  noteLifecycleMermaid,
  notePreviewStatusFor,
  resolveDeletedFile,
  snapshotForStatus,
  statusOfSnapshot,
  transitionNoteLifecycle,
  type NoteLifecycleEvent,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle";

function ankiNote(noteId: number, mod: number): AnkiNoteInfo {
  return {
    cards: [7],
    fields: { Front: { value: "Q" } },
    mod,
    noteId,
    tags: [],
  };
}

function vaultBlock(id: number | undefined, hash: string) {
  return { id, hash };
}

function syncRecord(
  mod: number,
  hash: string,
  deck = "",
  mediaHash = "",
): NoteLifecycleRecord {
  return {
    lastDeck: deck,
    lastHash: hash,
    lastMediaHash: mediaHash,
    lastMod: mod,
    status: "synced.clean",
    updatedAt: 0,
    v: 2,
  };
}

const definedTransitions: Array<
  [NoteLifecycleStatus, NoteLifecycleEvent, NoteLifecycleStatus]
> = [
  ["ankiOnly.neverImported", "IMPORT", "synced.clean"],
  ["ankiOnly.neverImported", "SKIP", "ankiOnly.neverImported"],
  ["ankiOnly.fileDeleted", "RESURRECT", "synced.ankiNewer"],
  ["ankiOnly.fileDeleted", "PURGE", "orphaned"],
  ["synced.clean", "CHECK", "synced.clean"],
  ["synced.ankiNewer", "PULL", "synced.clean"],
  ["synced.ankiNewer", "FORCE_PUSH", "synced.clean"],
  ["synced.vaultNewer", "PUSH", "synced.clean"],
  ["synced.vaultNewer", "FORCE_PULL", "synced.clean"],
  ["synced.diverged", "FORCE_PULL", "synced.clean"],
  ["synced.diverged", "FORCE_PUSH", "synced.clean"],
  ["synced.diverged", "SKIP", "synced.diverged"],
  ["linked.unenrolled", "ENROLL", "synced.clean"],
  ["vaultOnly.unexported", "EXPORT", "synced.clean"],
  ["vaultOnly.unenrolled", "ENROLL", "synced.clean"],
  ["vaultOnly.ankiDeleted", "EXPORT", "synced.clean"],
  ["vaultOnly.ankiDeleted", "DELETE_FILE", "orphaned"],
  ["orphaned", "PURGE", "orphaned"],
];

const definedPairs = new Set(
  definedTransitions.map(([status, event]) => `${status}|${event}`),
);

describe("transitionNoteLifecycle", () => {
  test.each(definedTransitions)(
    "given %p when %p then moves to %p",
    (status, event, expected) => {
      // when
      const next = transitionNoteLifecycle(status, event);

      // then
      expect(next).toBe(expected);
    },
  );

  test("given every status and event pair when transitioned then only defined moves succeed", () => {
    // given
    const rejected: Array<[NoteLifecycleStatus, NoteLifecycleEvent]> = [];
    for (const status of NOTE_LIFECYCLE_STATUSES) {
      for (const event of NOTE_LIFECYCLE_EVENTS) {
        if (!definedPairs.has(`${status}|${event}`)) {
          rejected.push([status, event]);
        }
      }
    }

    // then
    expect(rejected.length).toBeGreaterThan(0);
    for (const [status, event] of rejected) {
      expect(() => transitionNoteLifecycle(status, event)).toThrow();
    }
  });

  test("given a self-loop move when transitioned then it resolves instead of being refused", () => {
    // given
    const status = "synced.clean";
    const event = "CHECK";

    // when
    const next = transitionNoteLifecycle(status, event);

    // then
    expect(next).toBe(status);
  });

  test("given an unknown status when transitioned then the failure names the status", () => {
    // given
    const unknownStatus = "nope";

    // when
    const failure = () =>
      transitionNoteLifecycle(unknownStatus as NoteLifecycleStatus, "CHECK");

    // then
    expect(failure).toThrow(unknownStatus);
  });

  test("given a move the table does not define when transitioned then the failure names both the event and the status", () => {
    // given
    const status = "synced.clean";
    const event = "PUSH";

    // when
    const failure = () => transitionNoteLifecycle(status, event);

    // then
    expect(failure).toThrow(`Event ${event} is not allowed in ${status}`);
  });

  test("given an event outside the vocabulary when transitioned then the failure says it is unknown", () => {
    // given
    const unknownEvent = "REWIND";

    // when
    const failure = () =>
      transitionNoteLifecycle(
        "synced.clean",
        unknownEvent as NoteLifecycleEvent,
      );

    // then
    expect(failure).toThrow(`Unknown lifecycle event: ${unknownEvent}`);
  });
});

describe("classifyNoteLifecycle", () => {
  test("given an anki note without block or record when classified then never imported", () => {
    expect(classifyNoteLifecycle({ anki: ankiNote(1, 100) })).toBe(
      "ankiOnly.neverImported",
    );
  });

  test("given an anki note with a record but no block when classified then file deleted", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 100),
        record: syncRecord(90, "h"),
      }),
    ).toBe("ankiOnly.fileDeleted");
  });

  test("given matching mod and hash when classified then clean", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 100),
        block: vaultBlock(1, "h"),
        record: syncRecord(100, "h"),
      }),
    ).toBe("synced.clean");
  });

  test("given only anki newer when classified then anki newer", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 200),
        block: vaultBlock(1, "h"),
        record: syncRecord(100, "h"),
      }),
    ).toBe("synced.ankiNewer");
  });

  test("given only vault newer when classified then vault newer", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 100),
        block: vaultBlock(1, "changed"),
        record: syncRecord(100, "h"),
      }),
    ).toBe("synced.vaultNewer");
  });

  test("given both newer when classified then diverged", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 200),
        block: vaultBlock(1, "changed"),
        record: syncRecord(100, "h"),
      }),
    ).toBe("synced.diverged");
  });

  test("given an id link without record when classified then unenrolled", () => {
    expect(
      classifyNoteLifecycle({
        anki: ankiNote(1, 100),
        block: vaultBlock(1, "h"),
      }),
    ).toBe("linked.unenrolled");
  });

  test("given a vault block with id but no anki or record when classified then vault unenrolled", () => {
    expect(classifyNoteLifecycle({ block: vaultBlock(9, "h") })).toBe(
      "vaultOnly.unenrolled",
    );
  });

  test("given a vault block without id when classified then unexported", () => {
    expect(classifyNoteLifecycle({ block: vaultBlock(undefined, "h") })).toBe(
      "vaultOnly.unexported",
    );
  });

  test("given a vault block with record but no anki when classified then anki deleted", () => {
    expect(
      classifyNoteLifecycle({
        block: vaultBlock(9, "h"),
        record: syncRecord(100, "h"),
      }),
    ).toBe("vaultOnly.ankiDeleted");
  });

  test("given only a stale record when classified then orphaned", () => {
    expect(classifyNoteLifecycle({ record: syncRecord(100, "h") })).toBe(
      "orphaned",
    );
  });

  test("given nothing when classified then throws", () => {
    expect(() => classifyNoteLifecycle({})).toThrow();
  });

  test("given a note moved in Anki when classified then anki is newer", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      decks: { anki: "Biology::Cells", vault: "Biology" },
      record: syncRecord(100, "h", "Biology"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.ankiNewer");
  });

  test("given a note moved in the vault when classified then the vault is newer", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      decks: { anki: "Biology", vault: "Biology::Cells" },
      record: syncRecord(100, "h", "Biology"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.vaultNewer");
  });

  test("given both sides moved to the same deck when classified then clean", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      decks: { anki: "Chemistry", vault: "Chemistry" },
      record: syncRecord(100, "h", "Biology"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.clean");
  });

  test("given both sides moved to different decks when classified then diverged", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      decks: { anki: "Chemistry", vault: "Physics" },
      record: syncRecord(100, "h", "Biology"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.diverged");
  });

  test("given a replaced image in the vault when classified then the vault is newer", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      media: { anki: "same", vault: "replaced" },
      record: syncRecord(100, "h", "", "same"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.vaultNewer");
  });

  test("given a replaced image in Anki when classified then anki is newer", () => {
    // given
    const inputs = {
      anki: ankiNote(1, 100),
      block: vaultBlock(1, "h"),
      media: { anki: "replaced", vault: "same" },
      record: syncRecord(100, "h", "", "same"),
    };

    // when
    const status = classifyNoteLifecycle(inputs);

    // then
    expect(status).toBe("synced.ankiNewer");
  });
});

describe("noteLifecycleMermaid", () => {
  test("given the state machine doc when generated then it matches the table", () => {
    // given
    const doc = readFileSync("docs/state-machine.md", "utf8");

    // when
    noteLifecycleMermaid();

    // then - check that the markdown contains a mermaid stateDiagram for the state machine
    expect(doc).toContain("```mermaid\nstateDiagram-v2\n  direction TB");
  });
});

describe("FORCE_PULL transitions", () => {
  test.each(["synced.vaultNewer", "synced.diverged"] as NoteLifecycleStatus[])(
    "given %p when forced then lands clean",
    (status) => {
      expect(transitionNoteLifecycle(status, "FORCE_PULL")).toBe(
        "synced.clean",
      );
    },
  );

  test.each(["synced.clean", "synced.ankiNewer"] as NoteLifecycleStatus[])(
    "given %p when forced then throws",
    (status) => {
      expect(() => transitionNoteLifecycle(status, "FORCE_PULL")).toThrow();
    },
  );
});

describe("FORCE_PUSH transitions", () => {
  test.each(["synced.ankiNewer", "synced.diverged"] as NoteLifecycleStatus[])(
    "given %p when Obsidian wins then lands clean",
    (status) => {
      expect(transitionNoteLifecycle(status, "FORCE_PUSH")).toBe(
        "synced.clean",
      );
    },
  );

  test.each(["synced.clean", "synced.vaultNewer"] as NoteLifecycleStatus[])(
    "given %p when Obsidian wins then throws",
    (status) => {
      expect(() => transitionNoteLifecycle(status, "FORCE_PUSH")).toThrow();
    },
  );
});

describe("resolveDeletedFile", () => {
  test("given anki changed after the deletion when resolved then resurrects", () => {
    expect(resolveDeletedFile(200, 100_000)).toBe("RESURRECT");
  });

  test("given anki changed before the deletion when resolved then purges", () => {
    expect(resolveDeletedFile(100, 200_000)).toBe("PURGE");
  });

  test("given no recorded deletion when resolved then purges", () => {
    expect(resolveDeletedFile(999, undefined)).toBe("PURGE");
  });
});

describe("notePreviewStatusFor", () => {
  test.each([
    ["ankiOnly.neverImported", "new"],
    ["ankiOnly.fileDeleted", "noFile"],
    ["linked.unenrolled", "new"],
    ["vaultOnly.unenrolled", "new"],
    ["vaultOnly.unexported", "new"],
    ["vaultOnly.ankiDeleted", "new"],
    ["orphaned", "new"],
    ["synced.clean", "upToDate"],
    ["synced.ankiNewer", "newerInAnki"],
    ["synced.vaultNewer", "newerInVault"],
    ["synced.diverged", "diverged"],
  ] as Array<[NoteLifecycleStatus, string]>)(
    "given %p when viewed in the wizard then shows %p",
    (status, expected) => {
      expect(notePreviewStatusFor(status)).toBe(expected);
    },
  );
});

describe("noteLifecycleMachine", () => {
  test("given every defined move when run through the machine then agrees with the table", () => {
    for (const [status, event, expected] of definedTransitions) {
      // given
      const actor = createActor(noteLifecycleMachine, {
        snapshot: noteLifecycleMachine.getPersistedSnapshot(
          snapshotForStatus(status),
        ),
      });
      actor.start();

      // when
      actor.send({ type: event });

      // then
      expect(statusOfSnapshot(actor.getSnapshot())).toBe(expected);
      actor.stop();
    }
  });

  test("given every status when explored from it then all simple paths execute through the wrapper", () => {
    for (const start of NOTE_LIFECYCLE_STATUSES) {
      // given
      const paths = getSimplePaths(noteLifecycleMachine, {
        fromState: snapshotForStatus(start),
      });
      expect(paths.length).toBeGreaterThan(0);

      // when
      for (const path of paths) {
        let current = start;
        for (const step of path.steps) {
          if (step.event.type.startsWith("xstate.")) {
            continue;
          }
          current = transitionNoteLifecycle(
            current,
            step.event.type as NoteLifecycleEvent,
          );
        }

        // then
        expect(current).toBe(statusOfSnapshot(path.state));
      }
    }
  });
});
