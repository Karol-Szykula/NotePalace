/**
 * The manual settings merge must replace the manual scope and its ledger
 * records while leaving every other key and record untouched.
 */
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle-records";
import { mergeManualSettings } from "../../manual/lib/storage";

test("given foreign and manual records when merging then only manual records change", () => {
  // given
  const foreignKey = "customSetting";
  const foreignValue = { enabled: true };
  const foreignNoteId = 101;
  const manualNoteId = 102;
  const staleManualNoteId = 103;
  const newNoteId = 104;
  const foreignRecord = syncedCleanRecord({
    deck: "Real deck",
    hash: "foreign-hash",
    mediaHash: "empty",
    mod: 10,
    updatedAt: 0,
  });
  const manualRecord = syncedCleanRecord({
    deck: "Manual 01 - First sync",
    hash: "manual-hash",
    mediaHash: "empty",
    mod: 20,
    updatedAt: 0,
  });
  const staleManualRecord = syncedCleanRecord({
    deck: "Real deck",
    hash: "stale-hash",
    mediaHash: "empty",
    mod: 30,
    updatedAt: 0,
  });
  const newRecord = syncedCleanRecord({
    deck: "Manual 01 - First sync",
    hash: "new-hash",
    mediaHash: "empty",
    mod: 40,
    updatedAt: 0,
  });
  const stored = {
    [foreignKey]: foreignValue,
    ankiDeck: "Old deck",
    noteLifecycle: {
      [String(foreignNoteId)]: foreignRecord,
      [String(manualNoteId)]: manualRecord,
      [String(staleManualNoteId)]: staleManualRecord,
    },
    rootFolder: "Old root",
  };
  const manualDecks = new Set(["Manual 01 - First sync"]);
  const manualNoteIds = new Set([staleManualNoteId]);
  const records: Record<number, NoteLifecycleRecord> = {
    [newNoteId]: newRecord,
  };

  // when
  const merged = mergeManualSettings({
    ankiDeck: "Manual 01 - First sync",
    manualDecks,
    manualNoteIds,
    records,
    rootFolder: "manual",
    stored,
  });

  // then
  expect(merged.next[foreignKey]).toBe(foreignValue);
  expect(merged.next["rootFolder"]).toBe("manual");
  expect(merged.next["ankiDeck"]).toBe("Manual 01 - First sync");
  expect(merged.next["noteLifecycle"]).toEqual({
    [String(foreignNoteId)]: foreignRecord,
    [String(newNoteId)]: newRecord,
  });
  expect(merged.preservedRecordIds).toEqual([String(foreignNoteId)]);
});
