import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { Anki } from "src/services/anki/anki";
import { pushNotesToAnki, type PushedNote } from "src/services/commands/push";
import { pushedNoteTitle } from "src/services/commands/push-title";
import { mediaNameAllocator } from "src/services/vault/media";
import { AnkiConnectMock } from "../../../mocks/anki-connect";

AnkiConnectMock.install();

function pushedNote(deckName: string, noteId: number): PushedNote {
  const note = new CustomMappedNote({
    deckName,
    fields: { Front: "Q", Back: "A" },
    modelName: "Basic",
    noteId,
    reversed: false,
  });
  note.mediaNames = ["image.png"];
  note.mediaBase64Encoded = ["ZGF0YQ=="];
  return {
    file: `${deckName}/Q-${String(noteId)}.md`,
    hash: "hash",
    mediaHash: "media",
    note,
    source: { fields: {}, noteId, tags: [] },
  };
}

describe("pushNotesToAnki", () => {
  beforeEach(() => {
    AnkiConnectMock.reset();
    AnkiConnectMock.setResponder((request) => {
      const actions = (request.params["actions"] ?? []) as Array<{
        action: string;
      }>;
      return {
        error: null,
        result: actions.map(() => null),
      };
    });
  });

  test("given pushes in two decks with media when pushed then each deck keeps its own media request", async () => {
    // given
    const pushes = [pushedNote("Languages", 101), pushedNote("Medicine", 202)];

    // when
    await pushNotesToAnki(new Anki(), pushes);

    // then
    const mediaRequests = AnkiConnectMock.requests.filter((request) => {
      if (request.action !== "multi") {
        return false;
      }
      const actions = request.params["actions"] as Array<{ action: string }>;
      return actions.some((action) => action.action === "storeMediaFile");
    });
    expect(mediaRequests).toHaveLength(2);
    expect(
      mediaRequests.map((request) => {
        const actions = request.params["actions"] as Array<{ action: string }>;
        return actions.length;
      }),
    ).toEqual([1, 1]);
  });
});

describe("pushedNoteTitle", () => {
  test("given a pushed note with a front field then the front names it", () => {
    // given
    const pushed = pushedNote("Languages", 101);

    // when
    const title = pushedNoteTitle(pushed);

    // then
    expect(title).toBe("Q");
  });

  test("given a pushed note with an HTML front then the title is plain text", () => {
    // given
    const note = new CustomMappedNote({
      deckName: "Languages",
      fields: { Front: "<p>Q</p>" },
      modelName: "Basic",
      noteId: 101,
      reversed: false,
    });
    const pushed: PushedNote = {
      file: "Languages/Q-101.md",
      hash: "hash",
      mediaHash: "",
      note,
      source: { fields: {}, noteId: 101, tags: [] },
    };

    // when
    const title = pushedNoteTitle(pushed);

    // then
    expect(title).toBe("Q");
  });

  test("given a pushed note without a front field then the file names it", () => {
    // given
    const note = new CustomMappedNote({
      deckName: "Languages",
      fields: {},
      modelName: "Basic",
      noteId: 101,
      reversed: false,
    });
    const pushed: PushedNote = {
      file: "Languages/Note.md",
      hash: "hash",
      mediaHash: "",
      note,
      source: { fields: {}, noteId: 101, tags: [] },
    };

    // when
    const title = pushedNoteTitle(pushed);

    // then
    expect(title).toBe("Languages/Note.md");
  });
});

describe("mediaNameAllocator", () => {
  test("given one source when allocated twice then it keeps a single name", () => {
    // given
    const allocator = mediaNameAllocator();

    // when
    const first = allocator.allocate("a/img.png", "img.png");
    const second = allocator.allocate("a/img.png", "img.png");

    // then
    expect(first).toBe("img.png");
    expect(second).toBe("img.png");
  });

  test("given two sources sharing a basename when allocated then the second is suffixed", () => {
    // given
    const allocator = mediaNameAllocator();

    // when
    const first = allocator.allocate("a/img.png", "img.png");
    const second = allocator.allocate("b/img.png", "img.png");
    const third = allocator.allocate("c/img.png", "img.png");

    // then
    expect(first).toBe("img.png");
    expect(second).toBe("img-1.png");
    expect(third).toBe("img-2.png");
  });

  test("given distinct basenames when allocated then each keeps its own", () => {
    // given
    const allocator = mediaNameAllocator();

    // when
    const image = allocator.allocate("a/x.png", "x.png");
    const sound = allocator.allocate("a/y.mp3", "y.mp3");

    // then
    expect(image).toBe("x.png");
    expect(sound).toBe("y.mp3");
  });
});
