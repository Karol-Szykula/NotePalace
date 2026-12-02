import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { mediaNamesIn } from "../helpers/real-fixtures";
import { replaceDirectory } from "../helpers/replace-directory";

const url = process.env["ANKI_CONNECT_URL"] ?? "http://127.0.0.1:8765";
const deck = process.env["ANKI_CAPTURE_DECK"] ?? "test";
const directory = path.join(process.cwd(), "tests", "e2e", "fixtures", "data");
const mediaDirectory = path.join(directory, "media");

interface NoteField {
  readonly value: string;
}

interface NoteInfo {
  readonly fields: Record<string, NoteField>;
  readonly modelName: string;
  readonly tags: readonly string[];
}

interface NoteTemplate {
  readonly Back: string;
  readonly Front: string;
}

interface CaptureNote {
  readonly fields: Record<string, string>;
  readonly modelName: string;
  readonly tags: readonly string[];
}

interface CaptureModel {
  readonly css: string;
  readonly fields: readonly string[];
  readonly isCloze: boolean;
  readonly modelName: string;
  readonly templates: readonly {
    readonly Back: string;
    readonly Front: string;
    readonly Name: string;
  }[];
}

async function invoke<T>(
  action: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(url, {
    body: JSON.stringify({ action, params, version: 6 }),
    method: "POST",
  });
  if (!response.ok) {
    throw new Error(`${action} answered ${String(response.status)}`);
  }
  const payload = (await response.json()) as {
    readonly error: string | null;
    readonly result: T;
  };
  if (payload.error !== null) {
    throw new Error(`${action}: ${payload.error}`);
  }
  return payload.result;
}

function noteMedia(notes: readonly CaptureNote[]): string[] {
  const names = new Set<string>();
  for (const note of notes) {
    for (const value of Object.values(note.fields)) {
      for (const name of mediaNamesIn(value)) {
        names.add(name);
      }
    }
  }
  return [...names].sort();
}

async function modelFor(modelName: string): Promise<CaptureModel> {
  const [fields, templates, styling] = await Promise.all([
    invoke<string[]>("modelFieldNames", { modelName }),
    invoke<Record<string, NoteTemplate>>("modelTemplates", { modelName }),
    invoke<{ readonly css: string }>("modelStyling", { modelName }),
  ]);
  return {
    css: styling.css,
    fields,
    isCloze: /cloze/i.test(modelName),
    modelName,
    templates: Object.entries(templates).map(([Name, template]) => ({
      Back: template.Back,
      Front: template.Front,
      Name,
    })),
  };
}

async function captureNotes(): Promise<CaptureNote[]> {
  const noteIds = await invoke<number[]>("findNotes", {
    query: `deck:"${deck}"`,
  });
  const infos = await invoke<NoteInfo[]>("notesInfo", { notes: noteIds });
  return infos
    .map((info) => ({
      fields: Object.fromEntries(
        Object.entries(info.fields).map(([name, field]) => [name, field.value]),
      ),
      modelName: info.modelName,
      tags: [...info.tags].sort(),
    }))
    .sort((left, right) =>
      JSON.stringify(left).localeCompare(JSON.stringify(right)),
    );
}

async function captureModels(
  notes: readonly CaptureNote[],
): Promise<CaptureModel[]> {
  const modelNames = [...new Set(notes.map((note) => note.modelName))].sort();
  const models: CaptureModel[] = [];
  for (const modelName of modelNames) {
    models.push(await modelFor(modelName));
  }
  return models;
}

async function captureMedia(notes: readonly CaptureNote[]): Promise<string[]> {
  const media = noteMedia(notes);
  await replaceDirectory(mediaDirectory, async (directory) => {
    for (const name of media) {
      const data = await invoke<string | false>("retrieveMediaFile", {
        filename: name,
      });
      if (typeof data !== "string") {
        throw new Error(`Anki holds no media ${name}`);
      }
      await writeFile(path.join(directory, name), Buffer.from(data, "base64"));
    }
  });
  return media;
}

async function writeCapture(
  notes: readonly CaptureNote[],
  models: readonly CaptureModel[],
): Promise<void> {
  const target = path.join(directory, "real-notes.json");
  const staging = `${target}.next`;
  await writeFile(
    staging,
    `${JSON.stringify({ deck, models, notes }, null, 2)}\n`,
  );
  await rename(staging, target);
}

async function capture(): Promise<void> {
  const notes = await captureNotes();
  const models = await captureModels(notes);
  const media = await captureMedia(notes);
  await writeCapture(notes, models);
  console.log(
    `captured ${String(notes.length)} notes, ${String(models.length)} models and ${String(media.length)} media from ${deck}`,
  );
}

void capture().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
