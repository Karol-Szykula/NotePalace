/**
 * The fields a note yields through a pack mapping, and the model discovery a
 * mapping screen needs: the models a deck's notes use, their fields and
 * sample values, and the mapping a known model starts with.
 */
import { Anki } from "src/services/anki/anki";
import {
  buildYamlNoteFields,
  discoverDeckModels,
  discoverModel,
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

describe("buildYamlNoteFields", () => {
  test("given a note with front and back when the fields are built then both land with the tags", () => {
    // given
    const tags = ["math"];
    const note: AnkiNoteInfo = {
      fields: {
        Back: { value: "<p>A</p>" },
        Front: { value: "<p>Q</p>" },
      },
      modelName: "Basic",
      noteId: 1,
      tags,
    };

    // when
    const fields = buildYamlNoteFields(note, {
      Back: "Back",
      Front: "Front",
    });

    // then
    expect(fields).toEqual({ back: "A", front: "Q", tags: "math" });
  });

  test("given a cloze body and no front when the fields are built then the body becomes the front and the extra the back", () => {
    // given
    const tags = ["science"];
    const note: AnkiNoteInfo = {
      fields: {
        "Back Extra": { value: "<p>A</p>" },
        Text: { value: "<p>{{c1::Paris}}</p>" },
      },
      modelName: "Cloze",
      noteId: 2,
      tags,
    };

    // when
    const fields = buildYamlNoteFields(note, {
      "Back Extra": "Extra",
      Text: "Text",
    });

    // then
    expect(fields).toEqual({
      back: "A",
      front: "{{c1::Paris}}",
      tags: "science",
    });
  });

  test("given a note whose only content is the extra when the fields are built then the extra becomes the back", () => {
    // given
    const tags = ["science"];
    const note: AnkiNoteInfo = {
      fields: {
        "Back Extra": { value: "<p>A</p>" },
        Text: { value: "" },
      },
      modelName: "Cloze",
      noteId: 3,
      tags,
    };

    // when
    const fields = buildYamlNoteFields(note, {
      "Back Extra": "Extra",
      Text: "Text",
    });

    // then
    expect(fields).toEqual({ back: "A", front: "", tags: "science" });
  });

  test("given a note whose fields all convert to empty when the fields are built then the empty fields carry the tags", () => {
    // given
    const tags = ["5.1", "CompTia", "Net+"];
    const note: AnkiNoteInfo = {
      fields: {
        "Back Extra": { value: "" },
        Text: { value: "" },
      },
      modelName: "Cloze",
      noteId: 4,
      tags,
    };

    // when
    const fields = buildYamlNoteFields(note, {
      "Back Extra": "Extra",
      Text: "Text",
    });

    // then
    expect(fields).toEqual({
      back: "",
      front: "",
      tags: "5.1 CompTia Net+",
    });
  });
});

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

describe("discoverModel", () => {
  test("given notes of one model when discovered then the fields come from Anki's model and the samples from the notes", async () => {
    // given
    const anki = new Anki();
    jest.spyOn(anki, "modelFieldNames").mockResolvedValue(["Front", "Back"]);
    jest.spyOn(anki, "findNotes").mockResolvedValue([1, 2]);
    jest.spyOn(anki, "getNotes").mockResolvedValue(notes.slice(0, 2));

    // when
    const model = await discoverModel(anki, "Basic");

    // then
    expect(anki.findNotes).toHaveBeenCalledWith('note:"Basic"');
    expect(model?.modelName).toBe("Basic");
    expect(model?.fields).toEqual(["Front", "Back"]);
    expect(model?.sampleValues["Front"]).toBe("The capital of France");
  });

  test("given a sampled note without a field of the model when discovered then the field still lists without a sample", async () => {
    // given
    const anki = new Anki();
    jest
      .spyOn(anki, "modelFieldNames")
      .mockResolvedValue(["Front", "Back", "Extra"]);
    jest.spyOn(anki, "findNotes").mockResolvedValue([1, 2]);
    jest.spyOn(anki, "getNotes").mockResolvedValue(notes.slice(0, 2));

    // when
    const model = await discoverModel(anki, "Basic");

    // then
    expect(model?.fields).toEqual(["Front", "Back", "Extra"]);
    expect(model?.sampleValues["Extra"]).toBeUndefined();
  });

  test("given no notes of the model when discovered then the fields still come from Anki with empty samples", async () => {
    // given
    const anki = new Anki();
    jest.spyOn(anki, "modelFieldNames").mockResolvedValue(["Front", "Back"]);
    jest.spyOn(anki, "findNotes").mockResolvedValue([]);
    jest.spyOn(anki, "getNotes").mockResolvedValue([]);

    // when
    const model = await discoverModel(anki, "Exotic");

    // then
    expect(model?.fields).toEqual(["Front", "Back"]);
    expect(model?.sampleValues).toEqual({});
  });

  test("given a model Anki does not know when discovered then the discovery rejects", async () => {
    // given
    const anki = new Anki();
    jest
      .spyOn(anki, "modelFieldNames")
      .mockRejectedValue(new Error("Model was not found."));
    jest.spyOn(anki, "findNotes").mockResolvedValue([]);

    // when
    const discovery = discoverModel(anki, "Gone");

    // then
    await expect(discovery).rejects.toThrow("Model was not found.");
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
