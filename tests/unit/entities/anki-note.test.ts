import { AnkiNote } from "src/entities/anki-note";
import { CustomMappedNote } from "src/entities/custom-mapped-note";

function basicFields(): Record<string, string> {
  return { Front: "Q", Back: "A" };
}

function basicNote(): CustomMappedNote {
  return new CustomMappedNote({
    deckName: "Deck",
    fields: basicFields(),
    modelName: "Basic",
    noteId: 5,
    reversed: false,
    tags: ["tag"],
  });
}

describe("AnkiNote", () => {
  test("given an update when built then includes the note id", () => {
    // when
    const payload = basicNote().toPayload(true);

    // then
    expect(payload.id).toBe(5);
  });

  test("given stored media when read then returns filename pairs", () => {
    // given
    const note: AnkiNote = basicNote();
    note.mediaNames = ["a.png"];
    note.mediaBase64Encoded = ["ZGF0YQ=="];

    // when
    const medias = note.getMedias();

    // then
    expect(medias).toEqual([{ data: "ZGF0YQ==", filename: "a.png" }]);
  });
});

describe("CustomMappedNote", () => {
  test("given a custom model name when built then keeps it", () => {
    // given
    const note = new CustomMappedNote({
      deckName: "Deck",
      fields: { Question: "Q" },
      modelName: "My Model",
      noteId: 7,
      reversed: false,
    });

    // when
    const payload = note.toPayload(false);

    // then
    expect(payload.modelName).toBe("My Model");
  });
});

describe("getFormTemplate", () => {
  test("given a basic note when resolved then returns the basic shape", () => {
    // when
    const template = basicNote().getFormTemplate();

    // then
    expect(template.layout).toBe("basic");
    expect(template.primaryKey).toBe("front");
  });

  test("given a cloze note when resolved then returns the cloze shape", () => {
    // given
    const note = new CustomMappedNote({
      deckName: "Deck",
      fields: { Text: "t" },
      modelName: "Cloze",
      noteId: 6,
      reversed: false,
    });

    // when
    const template = note.getFormTemplate();

    // then
    expect(template.layout).toBe("cloze");
    expect(template.primaryKey).toBe("text");
  });

  test("given a custom note when resolved then keeps its model with basic keys", () => {
    // given
    const note = new CustomMappedNote({
      deckName: "Deck",
      fields: {},
      modelName: "My Model",
      noteId: 7,
      reversed: false,
    });

    // when
    const template = note.getFormTemplate();

    // then
    expect(template.layout).toBe("basic");
    expect(template.model).toBe("My Model");
  });
});
