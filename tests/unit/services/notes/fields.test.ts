/**
 * The model discovery a mapping screen needs: the models a deck's notes use,
 * their fields and sample values, and the mapping a known model starts with.
 */
import { Anki } from "src/services/anki/anki";
import {
  discoverDeckModels,
  initialFieldMappingsFor,
} from "src/services/notes/fields";
import type { AnkiNoteInfo } from "src/entities/anki-note";

const notes: AnkiNoteInfo[] = [
  {
    fields: {
      Back: { value: "Paris" },
      Front: { value: "The capital of France" },
    },
    modelName: "Basic",
    noteId: 1,
    tags: [],
  },
  {
    fields: {
      Back: { value: "4" },
      Front: { value: "What is 2 + 2?" },
    },
    modelName: "Basic",
    noteId: 2,
    tags: [],
  },
  {
    fields: {
      Text: { value: "The capital of France is {{c1::Paris}}." },
    },
    modelName: "Cloze",
    noteId: 3,
    tags: [],
  },
];

describe("discoverDeckModels", () => {
  test("given notes of two models when discovered then each model carries its fields and samples", async () => {
    // given
    const anki = new Anki();
    jest.spyOn(anki, "findNotes").mockResolvedValue([1, 2, 3]);
    jest.spyOn(anki, "getNotes").mockResolvedValue(notes);

    // when
    const models = await discoverDeckModels(anki, "Default");

    // then
    expect(models.map((model) => model.modelName).sort()).toEqual([
      "Basic",
      "Cloze",
    ]);
    const basic = models.find((model) => model.modelName === "Basic");
    expect(basic?.fields.sort()).toEqual(["Back", "Front"]);
    expect(basic?.sampleValues["Front"]).toBe("The capital of France");
  });
});

describe("initialFieldMappingsFor", () => {
  test("given a known model without a saved mapping then the built-in pack preselects its targets", () => {
    // given
    const models = [
      {
        fields: ["Front", "Back"],
        modelName: "Basic",
        sampleValues: {},
      },
    ];

    // when
    const mappings = initialFieldMappingsFor(models, {});

    // then
    expect(mappings["Basic"]).toEqual({ Back: "Back", Front: "Front" });
  });
});
