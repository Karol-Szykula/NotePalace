import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type {
  AnkiConnect,
  CardTemplate,
  NewNote,
} from "../model/anki/AnkiConnect.po";

export interface RealFixtures {
  readonly deck: string;
  readonly media: readonly string[];
  readonly models: readonly RealModel[];
  readonly notes: readonly RealNote[];
}

export interface RealModel {
  readonly css: string;
  readonly fields: readonly string[];
  readonly isCloze: boolean;
  readonly modelName: string;
  readonly templates: readonly CardTemplate[];
}

export interface RealNote {
  readonly fields: Record<string, string>;
  readonly modelName: string;
  readonly tags: readonly string[];
}

const fixturesDirectory = "tests/e2e/fixtures/data";
const fixturesFile = "real-notes.json";
const mediaDirectory = "media";
const mediaSourcePattern = /(<img[^>]*\ssrc=)(["']?)([^"'\s>]+)\2/gi;

export function storedMediaName(name: string): string {
  return name.toLowerCase();
}

export function seededNote(note: RealNote): RealNote {
  return {
    fields: Object.fromEntries(
      Object.entries(note.fields).map(([name, value]) => [
        name,
        withStoredMediaNames(value),
      ]),
    ),
    modelName: note.modelName,
    tags: note.tags,
  };
}

function withStoredMediaNames(value: string): string {
  return value.replace(
    mediaSourcePattern,
    (_whole, before: string, quote: string, name: string) =>
      `${before}${quote}${storedMediaName(name)}${quote}`,
  );
}

export async function loadRealFixtures(): Promise<RealFixtures> {
  const directory = path.join(process.cwd(), fixturesDirectory);
  const parsed = JSON.parse(
    await readFile(path.join(directory, fixturesFile), "utf8"),
  ) as Omit<RealFixtures, "media">;
  const media = (await readdir(path.join(directory, mediaDirectory))).sort();
  return { ...parsed, media };
}

export async function seedRealNotes(anki: AnkiConnect): Promise<void> {
  const fixtures = await seedRealModelsAndDeck(anki);
  await seedRealMedia(anki, fixtures);
  const clozeModels = new Set(
    fixtures.models
      .filter((model) => model.isCloze)
      .map((model) => model.modelName),
  );
  for (const note of fixtures.notes) {
    await addNoteCopy(
      anki,
      fixtures.deck,
      seededNote(note),
      clozeModels.has(note.modelName),
    );
  }
}

async function seedModels(
  anki: AnkiConnect,
  fixtures: RealFixtures,
): Promise<RealFixtures> {
  const existingModels = new Set(await anki.modelNames());
  for (const model of fixtures.models) {
    if (existingModels.has(model.modelName)) {
      continue;
    }
    await anki.createModel({
      cardTemplates: model.templates,
      css: model.css,
      inOrderFields: model.fields,
      isCloze: model.isCloze,
      modelName: model.modelName,
    });
  }
  return fixtures;
}

export async function seedRealModels(anki: AnkiConnect): Promise<RealFixtures> {
  const fixtures = await loadRealFixtures();
  return await seedModels(anki, fixtures);
}

async function seedRealModelsAndDeck(anki: AnkiConnect): Promise<RealFixtures> {
  const fixtures = await loadRealFixtures();
  await anki.createDeck(fixtures.deck);
  return await seedModels(anki, fixtures);
}

async function seedRealMedia(
  anki: AnkiConnect,
  fixtures: RealFixtures,
): Promise<void> {
  for (const name of fixtures.media) {
    const data = await readFile(
      path.join(process.cwd(), fixturesDirectory, mediaDirectory, name),
    );
    await anki.storeMediaFile(storedMediaName(name), data.toString("base64"));
  }
}

const clozeMarkerPattern = /\{\{c\d+::/;

export async function addNoteCopy(
  anki: AnkiConnect,
  deck: string,
  note: RealNote,
  isClozeModel: boolean,
): Promise<number> {
  const copy: NewNote = {
    deckName: deck,
    fields: note.fields,
    modelName: note.modelName,
    options: { allowDuplicate: true },
    tags: [...note.tags],
  };
  if (!isClozeModel && carriesClozeMarker(note.fields)) {
    return await addPlaceholderCopy(anki, copy, note);
  }
  return await addFirst(anki, copy);
}

// Anki validates cloze syntax on note creation and refuses it on a basic
// notetype ("Cloze deletion can only be used on Cloze note types" renders on
// the card), so the note lands as a placeholder updated afterwards.
async function addPlaceholderCopy(
  anki: AnkiConnect,
  copy: NewNote,
  note: RealNote,
): Promise<number> {
  const placeholder = { ...copy, fields: placeholderFields(note.fields) };
  const noteId = await addFirst(anki, placeholder);
  await anki.updateNoteFields({ fields: note.fields, id: noteId });
  return noteId;
}

function carriesClozeMarker(fields: Record<string, string>): boolean {
  return Object.values(fields).some((value) => clozeMarkerPattern.test(value));
}

async function addFirst(anki: AnkiConnect, note: NewNote): Promise<number> {
  const [noteId] = await anki.addNotes([note]);
  if (noteId === null || noteId === undefined) {
    throw new Error(`could not add the note for the model ${note.modelName}`);
  }
  return noteId;
}

function placeholderFields(
  fields: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(Object.keys(fields).map((name) => [name, name]));
}
