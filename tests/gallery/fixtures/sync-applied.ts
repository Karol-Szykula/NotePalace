import { CustomMappedNote } from "src/entities/custom-mapped-note";
import type { SyncApplied } from "src/services/commands/sync/apply";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";

function ankiNote(
  noteId: number,
  front: string,
  back: string,
  tags: string[] = ["french"],
) {
  return {
    cards: [7],
    fields: {
      Back: { value: back },
      Front: { value: front },
    },
    mod: 200,
    modelName: "Basic",
    noteId,
    tags,
  };
}

export const appliedRun: SyncApplied = {
  deletions: [
    { noteId: 401, path: "Languages/French/Old vocabulary.md" },
    { noteId: 402, path: null },
  ],
  enrollments: [
    {
      front: "Mitochondria",
      noteId: 103,
      path: "Biology/Mitochondria.md",
      record: syncedCleanRecord({
        deck: "Biology",
        hash: "hash",
        mediaHash: "",
        mod: 100,
      }),
    },
  ],
  forgets: [403],
  imports: [
    {
      deckName: "Languages::French",
      fields: { back: "Hello", front: "Bonjour", tags: "french" },
      mediaNames: [],
      mod: 100,
      model: "Basic",
      noteId: 101,
    },
    {
      deckName: "Languages::French",
      fields: { back: "Thank you", front: "Merci", tags: "french" },
      mediaNames: [],
      mod: 100,
      model: "Basic",
      noteId: 102,
    },
  ],
  pulls: [
    {
      block: {
        back: "The process by which plants make food",
        extra: {},
        front: "Photosynthesis",
        id: 102,
        model: "Basic",
        tags: "biology",
      },
      deckName: "Biology",
      file: "Biology/Photosynthesis.md",
      note: ankiNote(
        102,
        "Photosynthesis",
        "The process by which plants make food",
        ["biology"],
      ),
      status: "synced.diverged",
    },
  ],
  pushes: [
    {
      file: "Languages/French/The capital of France.md",
      hash: "hash",
      mediaHash: "media",
      note: new CustomMappedNote({
        deckName: "Languages::French",
        fields: { Front: "The capital of France" },
        modelName: "Basic",
        noteId: 104,
        reversed: false,
      }),
      source: ankiNote(104, "The capital of France", "Paris"),
    },
  ],
};
