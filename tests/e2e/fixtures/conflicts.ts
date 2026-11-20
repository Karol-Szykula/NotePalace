import { ankiFieldNames } from "../../../src/conf/constants";
import {
  skippedTarget,
  type FieldMapping,
} from "../../../src/entities/field-mapping";
import { noteShapeFor } from "../../../src/entities/note-shapes";
import { computeContentHash } from "../../../src/services/notes/content-hash";
import {
  syncedCleanRecord,
  type NoteLifecycleRecord,
} from "../../../src/services/notes/lifecycle-records";
import {
  builtInPackFor,
  notePackVersion,
} from "../../../src/services/notes/packs";
import { trimDashes } from "../../../src/utils";
import type { AnkiConnect } from "../model/anki/AnkiConnect.po";
import {
  addNoteCopy,
  seedRealModelsAndDeck,
  seededNote,
  type RealFixtures,
  type RealModel,
  type RealNote,
} from "./anki-real";
import type { VaultSeed } from "./vault";

const conflictMark = ' <span style="color: green">konflikt</span>';
const conflictDeck = "Default";
const packsFolder = ".obsidian/plugins/notepalace/packs";
const packFallbackName = "pack";
const mediaReferencePattern = /<img|\[sound:/i;

interface SeededConflict {
  readonly content: string;
  readonly file: string;
  readonly noteId: number;
  readonly record: NoteLifecycleRecord;
}

interface ConflictNoteForm {
  readonly back: string;
  readonly front: string;
  readonly id: number;
  readonly model: string;
  readonly tags: string;
}

interface ModelFields {
  readonly back: string;
  readonly front: string;
}

function safeName(value: string): string {
  return trimDashes(value.replace(/[^\p{L}\p{N}]+/gu, "-")) || packFallbackName;
}

function conflictFileStem(modelName: string): string {
  return `konflikt-${safeName(modelName)}`;
}

function packPath(modelName: string): string {
  return `${packsFolder}/${safeName(modelName)}.json`;
}

function modelFields(model: RealModel): ModelFields {
  const [front, back] = model.fields;
  if (front === undefined || back === undefined) {
    throw new Error(`the model ${model.modelName} has fewer than two fields`);
  }
  return { back, front };
}

function mappingFor(model: RealModel): FieldMapping {
  const mapping: FieldMapping = {};
  model.fields.forEach((field, index) => {
    mapping[field] =
      index === 0
        ? ankiFieldNames.front
        : index === 1
          ? ankiFieldNames.back
          : skippedTarget;
  });
  return mapping;
}

function packFilesFor(models: readonly RealModel[]): Record<string, string> {
  const files: Record<string, string> = {};
  for (const model of models) {
    if (builtInPackFor(model.modelName) !== undefined) {
      continue;
    }
    files[packPath(model.modelName)] = `${JSON.stringify(
      {
        formTemplate: noteShapeFor(model.modelName),
        mapping: mappingFor(model),
        modelName: model.modelName,
        packVersion: notePackVersion,
      },
      null,
      2,
    )}\n`;
  }
  return files;
}

function carriesMedia(note: RealNote): boolean {
  return Object.values(note.fields).some((value) =>
    mediaReferencePattern.test(value),
  );
}

function shortestTextOnlyNoteFor(
  fixtures: RealFixtures,
  model: RealModel,
): RealNote {
  const { front } = modelFields(model);
  const [note] = fixtures.notes
    .filter((candidate) => candidate.modelName === model.modelName)
    .filter((candidate) => !carriesMedia(candidate))
    .sort(
      (left, right) =>
        (left.fields[front] ?? "").length - (right.fields[front] ?? "").length,
    );
  if (note === undefined) {
    throw new Error(
      `the fixtures carry no text-only note for the model ${model.modelName}`,
    );
  }
  return note;
}

function noteFormBlock(note: ConflictNoteForm): string {
  return `\`\`\`note-form\n${JSON.stringify(note, null, 2)}\n\`\`\`\n`;
}

function conflictFront(front: string): string {
  return `${front}${conflictMark}`;
}

function conflictNote(
  seeded: RealNote,
  frontField: string,
  markedFront: string,
): RealNote {
  return {
    fields: { ...seeded.fields, [frontField]: markedFront },
    modelName: seeded.modelName,
    tags: seeded.tags,
  };
}

async function conflictRecord(
  note: RealNote,
  front: string,
  back: string,
): Promise<NoteLifecycleRecord> {
  const baselineHash = await computeContentHash(
    front,
    back,
    note.tags.join(" "),
    note.modelName,
  );
  return syncedCleanRecord({
    deck: conflictDeck,
    hash: baselineHash,
    mediaHash: "",
    mod: 0,
  });
}

async function seedConflictForModel(
  anki: AnkiConnect,
  fixtures: RealFixtures,
  model: RealModel,
  clozeModels: ReadonlySet<string>,
): Promise<SeededConflict> {
  const fields = modelFields(model);
  const note = shortestTextOnlyNoteFor(fixtures, model);
  const seeded = seededNote(note);
  const front = seeded.fields[fields.front] ?? "";
  const back = seeded.fields[fields.back] ?? "";
  const markedFront = conflictFront(front);
  const noteId = await addNoteCopy(
    anki,
    conflictDeck,
    conflictNote(seeded, fields.front, markedFront),
    clozeModels.has(note.modelName),
  );
  const file = `${conflictFileStem(model.modelName)}.md`;
  return {
    content: noteFormBlock({
      back,
      front: markedFront,
      id: noteId,
      model: model.modelName,
      tags: note.tags.join(" "),
    }),
    file,
    noteId,
    record: await conflictRecord(note, front, back),
  };
}

export async function seedColoredConflicts(
  anki: AnkiConnect,
): Promise<VaultSeed> {
  const fixtures = await seedRealModelsAndDeck(anki);
  await anki.createDeck(conflictDeck);
  const clozeModels = new Set(
    fixtures.models
      .filter((model) => model.isCloze)
      .map((model) => model.modelName),
  );
  const files = packFilesFor(fixtures.models);
  const records: Record<number, NoteLifecycleRecord> = {};
  let activeFile: string | undefined;
  for (const model of fixtures.models) {
    const seeded = await seedConflictForModel(
      anki,
      fixtures,
      model,
      clozeModels,
    );
    files[seeded.file] = seeded.content;
    activeFile ??= seeded.file;
    records[seeded.noteId] = seeded.record;
  }
  if (activeFile === undefined) {
    throw new Error("the fixtures carry no model to open");
  }
  return {
    activeFile,
    files,
    isFormNoteIncluded: false,
    settings: { noteLifecycle: records },
  };
}
