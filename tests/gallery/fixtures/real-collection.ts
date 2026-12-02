import capture from "../../e2e/fixtures/data/real-notes.json";
import { realMedia } from "virtual:real-media";
import type { Vault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import type { ISettings } from "src/conf/settings";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { computeContentHash } from "src/services/notes/content-hash";
import { discoverModel } from "src/services/notes/fields";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import { AnkiConnectMock } from "../../mocks/anki-connect";
import {
  fixturesFrom,
  mediaNamesIn,
  type RealFixtures,
  type RealNote,
} from "../../helpers/real-fixtures";
import { createSettings } from "../../helpers/settings";
import { formBlock, respondWithDecks } from "../../helpers/sync-fixtures";
import { required } from "../../helpers/required";
import { vaultWith } from "../../helpers/vault-with";

const baseNoteId = 1000;
const recordSuffix = " (synced)";
const vaultSuffix = " (vault)";

export interface PreparedCollection {
  readonly mappingModels: readonly SyncMappingModel[];
  readonly plan: SyncPlan;
}

interface Conflict {
  readonly back: string;
  readonly front: string;
  readonly noteId: number;
  readonly tags: string;
  readonly vaultFront: string;
}

const collections = new Map<string, PreparedCollection>();

const fixtures: RealFixtures = fixturesFrom(capture, Object.keys(realMedia));

function noteIdFor(index: number): number {
  return baseNoteId + index;
}

function indexOf(predicate: (note: RealNote) => boolean, what: string): number {
  const index = fixtures.notes.findIndex(predicate);
  if (index < 0) {
    throw new Error(`the capture holds no ${what}`);
  }
  return index;
}

function noteAt(index: number): RealNote {
  return required(fixtures.notes[index], `note ${String(index)}`);
}

function conflictAt(index: number): Conflict {
  const note = noteAt(index);
  const [front = "", back = ""] = Object.values(note.fields);
  return {
    back,
    front,
    noteId: noteIdFor(index),
    tags: note.tags.join(" "),
    vaultFront: `${front}${vaultSuffix}`,
  };
}

function mediaName(note: RealNote): string | null {
  for (const value of Object.values(note.fields)) {
    const [name] = mediaNamesIn(value);
    if (name !== undefined) {
      return name;
    }
  }
  return null;
}

function ankiNotes(): AnkiNoteInfo[] {
  return fixtures.notes.map((note, index) => ({
    cards: [index + 1],
    fields: Object.fromEntries(
      Object.entries(note.fields).map(([name, value]) => [name, { value }]),
    ),
    mod: 100,
    modelName: note.modelName,
    noteId: noteIdFor(index),
    tags: [...note.tags],
  }));
}

function mediaBase64(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(realMedia).map(([name, dataUrl]) => [
      name,
      dataUrl.split(",")[1] ?? "",
    ]),
  );
}

function buildVault(conflict: Conflict): Vault {
  const image = indexOf(
    (note) => mediaName(note) !== null,
    "note with an image",
  );
  const imageName = required(mediaName(noteAt(image)), "image");
  return vaultWith({
    "test/Conflict.md": `${formBlock(
      conflict.vaultFront,
      conflict.back,
      conflict.noteId,
      conflict.tags,
    )}\n`,
    [`test/attachments/${imageName}`]: atob(
      realMedia[imageName]?.split(",")[1] ?? "",
    ),
  });
}

async function buildSettings(conflict: Conflict): Promise<ISettings> {
  const hash = await computeContentHash(
    `${conflict.front}${recordSuffix}`,
    conflict.back,
    conflict.tags,
    "Basic",
  );
  return createSettings({
    noteLifecycle: {
      [conflict.noteId]: syncedCleanRecord({
        deck: fixtures.deck,
        hash,
        mediaHash: "",
        mod: 100,
        updatedAt: 0,
      }),
    },
  });
}

async function discoverMappings(
  anki: Anki,
  plan: SyncPlan,
): Promise<SyncMappingModel[]> {
  return await Promise.all(
    plan.blockedModels.map(async (blocked) => {
      const discovered = await discoverModel(anki, blocked.modelName);
      return {
        count: blocked.count,
        fields: discovered.fields,
        id: blocked.modelName,
        modelName: blocked.modelName,
        sampleValues: discovered.sampleValues,
      };
    }),
  );
}

export function requiredCollection(storyId: string): PreparedCollection {
  return required(collections.get(storyId), `the collection for ${storyId}`);
}

export function resetCollectionState(): void {
  collections.clear();
}

export async function prepareCollection(storyId: string): Promise<void> {
  AnkiConnectMock.install();
  AnkiConnectMock.reset();
  respondWithDecks({ [fixtures.deck]: ankiNotes() }, mediaBase64());
  const conflict = conflictAt(
    indexOf((note) => note.modelName === "Basic", "Basic note"),
  );
  const vault = buildVault(conflict);
  const settings = await buildSettings(conflict);
  const anki = new Anki();
  const plan = await planSync(anki, vault, settings, obsidianYamlEngine);
  collections.set(storyId, {
    mappingModels: await discoverMappings(anki, plan),
    plan,
  });
}
