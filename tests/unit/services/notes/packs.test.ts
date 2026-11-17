/**
 * @jest-environment jsdom
 *
 * App.createConfigured__ touches DOM globals.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import type { FieldMapping } from "src/entities/field-mapping";
import { noteShapeFor } from "src/entities/note-shapes";
import {
  builtInPackFor,
  cachedPackResolver,
  loadPack,
  notePackVersion,
  packForModel,
  packsForModels,
  savePack,
  savePacks,
  type NotePack,
} from "src/services/notes/packs";

function mockVault(): ObsidianVault {
  const app = App.createConfigured__({ files: {} });
  return app.vault as unknown as ObsidianVault;
}

describe("builtInPackFor", () => {
  test("given each text built-in when resolved then returns a pack with auto mapping", async () => {
    // given
    const models = [
      "Basic",
      "Basic (and reversed card)",
      "Basic (optional reversed card)",
      "Basic (type in the answer)",
      "Cloze",
    ];

    // when
    const packs = models.map((model) => builtInPackFor(model));

    // then
    expect(packs).toHaveLength(5);
    for (const pack of packs) {
      expect(pack?.packVersion).toBe(notePackVersion);
    }
    expect(builtInPackFor("Cloze")?.mapping).toEqual({
      Text: "Text",
      "Back Extra": "Extra",
    });
    expect(builtInPackFor("Cloze")?.formTemplate.layout).toBe("cloze");
  });

  test("given the optional reversed model when resolved then skips add reverse", async () => {
    // when
    const pack = builtInPackFor("Basic (optional reversed card)");

    // then
    expect(pack?.mapping).toEqual({
      Front: "Front",
      Back: "Back",
      "Add Reverse": "Skip",
    });
  });

  test("given an unknown model when resolved then returns nothing", async () => {
    // when
    const pack = builtInPackFor("Custom Model");

    // then
    expect(pack).toBeUndefined();
  });
});

describe("savePack and loadPack", () => {
  test("given a custom pack when saved and loaded then round-trips", async () => {
    // given
    const vault = mockVault();
    const pack: NotePack = {
      packVersion: notePackVersion,
      modelName: "My Model",
      mapping: { Question: "Front", Answer: "Back", Hint: "Skip" },
      formTemplate: {
        layout: "basic",
        model: "My Model",
        primaryKey: "front",
        primaryLabelKey: "noteForm.front",
        secondaryKey: "back",
        secondaryLabelKey: "noteForm.back",
      },
    };

    // when
    await savePack(vault, pack);
    const loaded = await loadPack(vault, "My Model");

    // then
    expect(loaded).toEqual(pack);
  });

  test("given a vault blind to dot paths when saved then still writes through the adapter", async () => {
    // given
    const app = App.createConfigured__({ files: {} });
    const vault = app.vault as unknown as ObsidianVault;
    vault.create = jest.fn(async () => {
      throw new Error("vault API cannot see .obsidian paths");
    });
    vault.getAbstractFileByPath = jest.fn(() => null);
    const pack: NotePack = {
      packVersion: notePackVersion,
      modelName: "My Model",
      mapping: { Question: "Front" },
      formTemplate: {
        layout: "basic",
        model: "My Model",
        primaryKey: "front",
        primaryLabelKey: "noteForm.front",
        secondaryKey: "back",
        secondaryLabelKey: "noteForm.back",
      },
    };

    // when
    await savePack(vault, pack);

    // then
    expect(vault.create).not.toHaveBeenCalled();
    const loaded = await loadPack(vault, "My Model");
    expect(loaded).toEqual(pack);
  });

  test("given no pack file when loaded then returns nothing", async () => {
    // when
    const loaded = await loadPack(mockVault(), "Missing Model");

    // then
    expect(loaded).toBeUndefined();
  });

  test("given a corrupt pack file when loaded then returns nothing", async () => {
    // given
    const app = App.createConfigured__({
      files: {
        ".obsidian/plugins/notepalace/packs/My-Model.json": "not json{{{",
      },
    });
    const vault = app.vault as unknown as ObsidianVault;

    // when
    const loaded = await loadPack(vault, "My Model");

    // then
    expect(loaded).toBeUndefined();
  });
});

describe("cachedPackResolver", () => {
  test("given the same custom model when resolved twice then the vault is read once", async () => {
    // given
    const vault = mockVault();
    const pack: NotePack = {
      packVersion: notePackVersion,
      modelName: "My Model",
      mapping: { Question: "Front" },
      formTemplate: {
        layout: "basic",
        model: "My Model",
        primaryKey: "front",
        primaryLabelKey: "noteForm.front",
        secondaryKey: "back",
        secondaryLabelKey: "noteForm.back",
      },
    };
    await savePack(vault, pack);
    const read = jest.spyOn(vault.adapter, "read");
    const resolve = cachedPackResolver(vault);

    // when
    await resolve("My Model");
    await resolve("My Model");

    // then
    expect(read).toHaveBeenCalledTimes(1);
  });

  test("given a built-in model when resolved twice then the vault is never read", async () => {
    // given
    const vault = mockVault();
    const read = jest.spyOn(vault.adapter, "read");
    const resolve = cachedPackResolver(vault);

    // when
    await resolve("Basic");
    await resolve("Basic");

    // then
    expect(read).not.toHaveBeenCalled();
  });
});

describe("packForModel", () => {
  test("given a built-in model when resolved then returns it without touching the vault", async () => {
    // when
    const pack = await packForModel(mockVault(), "Basic");

    // then
    expect(pack?.modelName).toBe("Basic");
  });

  test("given a saved custom model when resolved then loads it from the vault", async () => {
    // given
    const vault = mockVault();
    await savePack(vault, {
      packVersion: notePackVersion,
      modelName: "My Model",
      mapping: { Question: "Front" },
      formTemplate: {
        layout: "basic",
        model: "My Model",
        primaryKey: "front",
        primaryLabelKey: "noteForm.front",
        secondaryKey: "back",
        secondaryLabelKey: "noteForm.back",
      },
    });

    // when
    const pack = await packForModel(vault, "My Model");

    // then
    expect(pack?.mapping).toEqual({ Question: "Front" });
  });
});

describe("savePacks", () => {
  const pack = (modelName: string): NotePack => ({
    formTemplate: noteShapeFor(modelName),
    mapping: { Front: "Front" },
    modelName,
    packVersion: notePackVersion,
  });

  test("given two packs when one write rejects then the error names the failed model and the other is written", async () => {
    // given
    const vault = mockVault();
    const realWrite = vault.adapter.write.bind(vault.adapter);
    jest
      .spyOn(vault.adapter, "write")
      .mockImplementation(async (path: string, data: string) => {
        if (path.includes("Broken")) {
          throw new Error("disk full");
        }
        return realWrite(path, data);
      });

    // when
    const packs = [pack("Alpha"), pack("Broken::Model")];
    const outcome = await savePacks(vault, packs).then(
      () => undefined,
      (error: unknown) => error,
    );

    // then
    expect(outcome).toEqual(
      new Error("could not save the packs for: Broken::Model (disk full)"),
    );
    expect(await loadPack(vault, "Alpha")).toEqual(pack("Alpha"));
  });

  test("given three packs when two writes reject then the error lists both with their reasons", async () => {
    // given
    const vault = mockVault();
    const realWrite = vault.adapter.write.bind(vault.adapter);
    jest
      .spyOn(vault.adapter, "write")
      .mockImplementation(async (path: string, data: string) => {
        if (!path.includes("Alpha")) {
          throw new Error(path.includes("Beta") ? "disk full" : "locked");
        }
        return realWrite(path, data);
      });

    // when
    const packs = [pack("Alpha"), pack("Broken::Beta"), pack("Broken::Gamma")];
    const outcome = await savePacks(vault, packs).then(
      () => undefined,
      (error: unknown) => error,
    );

    // then
    expect(outcome).toEqual(
      new Error(
        "could not save the packs for: Broken::Beta (disk full), Broken::Gamma (locked)",
      ),
    );
  });

  test("given packs that all write when saved then nothing throws", async () => {
    // given
    const vault = mockVault();

    // when
    const outcome = await savePacks(vault, [pack("Alpha"), pack("Beta")]).then(
      () => "saved",
      (error: unknown) => String(error),
    );

    // then
    expect(outcome).toBe("saved");
    expect(await loadPack(vault, "Alpha")).toEqual(pack("Alpha"));
    expect(await loadPack(vault, "Beta")).toEqual(pack("Beta"));
  });
});

describe("packsForModels", () => {
  test("given a model whose every field maps to a real target when the packs are built then the pack carries the shape, the mapping and the version", () => {
    // given
    const models = [
      { fields: ["Question", "Answer"], modelName: "Exotic", sampleValues: {} },
    ];
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Answer: "Back", Question: "Front" },
    };

    // when
    const packs = packsForModels(models, mappings);

    // then
    expect(packs).toEqual([
      {
        formTemplate: noteShapeFor("Exotic"),
        mapping: { Answer: "Back", Question: "Front" },
        modelName: "Exotic",
        packVersion: notePackVersion,
      },
    ]);
  });

  test("given a model with a field on Skip when the packs are built then the model gets no pack", () => {
    // given
    const models = [
      { fields: ["Question", "Answer"], modelName: "Exotic", sampleValues: {} },
    ];
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Answer: "Skip", Question: "Front" },
    };

    // when
    const packs = packsForModels(models, mappings);

    // then
    expect(packs).toEqual([]);
  });

  test("given a mapping that misses a field of the model when the packs are built then the model gets no pack", () => {
    // given
    const models = [
      { fields: ["Question", "Answer"], modelName: "Exotic", sampleValues: {} },
    ];
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Question: "Front" },
    };

    // when
    const packs = packsForModels(models, mappings);

    // then
    expect(packs).toEqual([]);
  });

  test("given a model without a mapping when the packs are built then the model gets no pack", () => {
    // given
    const models = [
      { fields: ["Question"], modelName: "Exotic", sampleValues: {} },
    ];
    const mappings: Record<string, FieldMapping> = {};

    // when
    const packs = packsForModels(models, mappings);

    // then
    expect(packs).toEqual([]);
  });

  test("given two models where one is fully mapped when the packs are built then only the mapped one is listed", () => {
    // given
    const models = [
      { fields: ["Kanji"], modelName: "Luka", sampleValues: {} },
      { fields: ["Question"], modelName: "Exotic", sampleValues: {} },
    ];
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Question: "Front" },
    };

    // when
    const packs = packsForModels(models, mappings);

    // then
    expect(packs.map((pack) => pack.modelName)).toEqual(["Exotic"]);
  });
});
