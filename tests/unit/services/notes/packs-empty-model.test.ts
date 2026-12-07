/**
 * @jest-environment jsdom
 *
 * A model Anki does not know has no fields, so the mapping screen cannot build
 * a pack that would export empty notes.
 */
import type { FieldMapping } from "src/entities/field-mapping";
import { packsForModels } from "src/services/notes/packs";

test("given a model with no fields when the packs are built then the model gets no pack", () => {
  // given
  const models = [{ fields: [], modelName: "Missing", sampleValues: {} }];
  const mappings: Record<string, FieldMapping> = { Missing: {} };

  // when
  const packs = packsForModels(models, mappings);

  // then
  expect(packs).toEqual([]);
});
