/**
 * The captured notes seed the harness with the real collection's shapes: every
 * note answers what the capture holds, the models keep their field order, and
 * every referenced image resolves.
 */
import type { NoteInfo } from "./model/anki/AnkiConnect.po";
import {
  loadRealFixtures,
  seededNote,
  seedRealNotes,
  storedMediaName,
  type RealNote,
} from "./fixtures/anki-real";
import { expect, test } from "./fixtures";

interface ComparableNote {
  readonly fields: Record<string, string>;
  readonly modelName: string;
  readonly tags: readonly string[];
}

function comparable(note: RealNote | NoteInfo): ComparableNote {
  const fields =
    "fields" in note && note.fields !== undefined
      ? Object.fromEntries(
          Object.entries(note.fields).map(([name, field]) => [
            name,
            typeof field === "string" ? field : field.value,
          ]),
        )
      : {};
  return {
    fields,
    modelName: note.modelName,
    tags: [...note.tags].sort(),
  };
}

function sortedByJson(notes: readonly ComparableNote[]): ComparableNote[] {
  return [...notes].sort((left, right) =>
    JSON.stringify(left).localeCompare(JSON.stringify(right)),
  );
}

test("given the captured notes are seeded when Anki is queried then every note answers with the captured fields", async ({
  anki,
}) => {
  // given
  const fixtures = await loadRealFixtures();
  await seedRealNotes(anki);

  // when
  const noteIds = await anki.findNotes(`deck:${fixtures.deck}`);
  const seeded = await anki.notesInfo(noteIds);

  // then
  expect(sortedByJson(seeded.map(comparable))).toEqual(
    sortedByJson(fixtures.notes.map(seededNote).map(comparable)),
  );
});

test("given the captured models are seeded when their fields are read then the order matches the capture", async ({
  anki,
}) => {
  // given
  const fixtures = await loadRealFixtures();
  await seedRealNotes(anki);

  // when
  const fieldsByName = await Promise.all(
    fixtures.models.map(async (model) => ({
      fields: await anki.modelFieldNames(model.modelName),
      modelName: model.modelName,
    })),
  );

  // then
  expect(fieldsByName).toEqual(
    fixtures.models.map((model) => ({
      fields: [...model.fields],
      modelName: model.modelName,
    })),
  );
});

test("given the captured media is seeded when every image is read then it resolves", async ({
  anki,
}) => {
  // given
  const fixtures = await loadRealFixtures();
  await seedRealNotes(anki);

  // when
  const resolved = await Promise.all(
    fixtures.media.map((name) => anki.retrieveMediaFile(storedMediaName(name))),
  );

  // then
  expect(resolved.filter((result) => result === false)).toEqual([]);
});

test("given the captured notes are seeded when their image references are read then every reference resolves", async ({
  anki,
}) => {
  // given
  const fixtures = await loadRealFixtures();
  await seedRealNotes(anki);
  const sourcePattern = /<img[^>]*\ssrc=["']?([^"'\s>]+)/gi;

  // when
  const noteIds = await anki.findNotes(`deck:${fixtures.deck}`);
  const notes = await anki.notesInfo(noteIds);
  const sources = new Set<string>();
  for (const note of notes) {
    for (const field of Object.values(note.fields)) {
      for (const match of field.value.matchAll(sourcePattern)) {
        const name = match[1];
        if (name !== undefined) {
          sources.add(name);
        }
      }
    }
  }
  const resolvedSources = await Promise.all(
    [...sources].map((name) => anki.retrieveMediaFile(name)),
  );

  // then
  expect(sources.size).toBeGreaterThan(0);
  expect(resolvedSources.filter((result) => result === false)).toEqual([]);
});
