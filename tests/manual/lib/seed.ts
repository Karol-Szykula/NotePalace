import path from "node:path";
import { defaultAnkiConnectUrl } from "src/conf/constants";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle-records";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { describeError } from "src/utils";
import {
  AnkiConnect,
  type NewNote,
  type NoteInfo,
} from "../../helpers/anki-connect-client";
import {
  cardSourcePath,
  cardTargetPath,
  ankiMediaNames,
  fixtureDeckRoots,
  fixtureMediaPattern,
  hasAnkiSide,
  isFixtureDeckName,
  loadMediaBytes,
  mediaByName,
  seededDecks,
  mediaSourcePath,
  readmeSourcePath,
  readmeTargetPath,
  seedTarget,
  scopeDeckName,
  targetFolderPath,
  targetMediaFolder,
  vaultContentFor,
  type ManualFixtures,
  type ManualMedia,
  type ManualNote,
  type ManualScenario,
  type ManualTarget,
} from "./fixtures";
import { noteFileName, noteHashes, serializeNoteForm } from "./note-form";
import {
  assertPluginInstalled,
  cleanPluginRuntime,
  copyBinary,
  copyFileIfExists,
  isFile,
  preparedSettings,
  readSettings,
  settingsFile,
  wipeVault,
  writeJson,
  writeText,
  type StoredSettings,
} from "./storage";
import { verifyIsolation, verifyPrepared } from "./verify";

const manualVaultOnlyNoteIdBase = 4_000_000_000_000;

export interface ManualCommandOptions {
  ankiConnectUrl?: string;
  testsManualDir: string;
  vaultDir: string;
}

export interface PrepareReport {
  decks: number;
  media: number;
  notes: number;
  scenarios: readonly string[];
  seeds: readonly string[];
  vaultNotes: number;
}

interface PendingAnkiNote {
  key: string;
  note: ManualNote;
  target: ManualTarget;
}

const newAnkiNoteOptions = { allowDuplicate: true };
const partialPreparationHint =
  "the vault and Anki hold a partial preparation; run the command again to reset them";

function isSameFields(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((field, index) => field === right[index])
  );
}

function pendingAnkiNotes(fixtures: ManualFixtures): PendingAnkiNote[] {
  const pending: PendingAnkiNote[] = [];
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      if (
        !hasAnkiSide(note) ||
        note.anki === undefined ||
        note.anki === false
      ) {
        continue;
      }
      pending.push({
        key: note.key,
        note,
        target: seedTarget(seed, note),
      });
    }
  }
  return pending;
}

function ankiPayload(entry: PendingAnkiNote): NewNote {
  if (entry.note.anki === undefined || entry.note.anki === false) {
    throw new Error(`note ${entry.note.key} has no Anki side`);
  }
  return {
    deckName: entry.target.deck,
    fields: { ...entry.note.anki.fields },
    modelName: entry.note.model,
    options: newAnkiNoteOptions,
    tags: [...entry.note.anki.tags],
  };
}

async function recreateDecks(
  anki: AnkiConnect,
  fixtures: ManualFixtures,
): Promise<string[]> {
  const existing = await anki.deckNames();
  const roots = fixtureDeckRoots(fixtures);
  const owned = existing.filter((deck) => isFixtureDeckName(deck, roots));
  if (owned.length > 0) {
    await anki.deleteDecks(owned);
  }
  const decks = seededDecks(fixtures);
  for (const deck of decks) {
    await anki.createDeck(deck);
  }
  return decks;
}

async function removeFixtureMedia(anki: AnkiConnect): Promise<void> {
  const names = await anki.mediaFileNames(fixtureMediaPattern);
  for (const name of names) {
    await anki.deleteMediaFile(name);
  }
}

async function ensureModels(
  anki: AnkiConnect,
  fixtures: ManualFixtures,
): Promise<void> {
  const existing = new Set(await anki.modelNames());
  for (const model of fixtures.models) {
    if (existing.has(model.modelName)) {
      const current = await anki.modelFieldNames(model.modelName);
      if (!isSameFields(current, model.inOrderFields)) {
        throw new Error(
          `model ${model.modelName} already exists with different fields; use a fresh Anki profile`,
        );
      }
      continue;
    }
    await anki.createModel(model);
  }
}

async function storeMedia(
  anki: AnkiConnect,
  mediaBytes: ReadonlyMap<string, Buffer>,
): Promise<void> {
  for (const [name, bytes] of mediaBytes) {
    await anki.storeMediaFile(name, bytes.toString("base64"));
  }
}

async function createAnkiNotes(
  anki: AnkiConnect,
  pending: readonly PendingAnkiNote[],
): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  if (pending.length === 0) {
    return ids;
  }
  const results = await anki.addNotes(pending.map(ankiPayload));
  if (results.length !== pending.length) {
    throw new Error(
      `AnkiConnect returned ${String(results.length)} ids for ${String(pending.length)} notes`,
    );
  }
  pending.forEach((entry, index) => {
    const id = results[index];
    if (id === null || id === undefined) {
      throw new Error(`AnkiConnect refused the note ${entry.note.key}`);
    }
    ids.set(entry.key, id);
  });
  return ids;
}

interface AnkiSeed {
  ids: Map<string, number>;
  infosById: Map<number, NoteInfo>;
  mediaBytes: Map<string, Buffer>;
}

async function seedAnki(
  anki: AnkiConnect,
  fixtures: ManualFixtures,
  testsManualDir: string,
): Promise<AnkiSeed> {
  await ensureModels(anki, fixtures);
  const ankiMedia = new Set(ankiMediaNames(fixtures));
  const mediaBytes = await loadMediaBytes(
    {
      ...fixtures,
      media: fixtures.media.filter((entry) => ankiMedia.has(entry.name)),
    },
    testsManualDir,
  );
  await storeMedia(anki, mediaBytes);
  const ids = await createAnkiNotes(anki, pendingAnkiNotes(fixtures));
  const infos = ids.size === 0 ? [] : await anki.notesInfo([...ids.values()]);
  return {
    ids,
    infosById: new Map(infos.map((info) => [info.noteId, info])),
    mediaBytes,
  };
}

async function copyMediaToVault(
  vaultDir: string,
  testsManualDir: string,
  target: ManualTarget,
  names: readonly string[],
  sources: ReadonlyMap<string, ManualMedia>,
): Promise<void> {
  for (const name of names) {
    const entry = sources.get(name);
    if (entry === undefined) {
      throw new Error(`media ${name} is not declared`);
    }
    await copyBinary(
      mediaSourcePath(testsManualDir, entry),
      path.join(vaultDir, targetMediaFolder(target), name),
    );
  }
}

async function writeVaultNote(
  options: ManualCommandOptions,
  note: ManualNote,
  target: ManualTarget,
  id: number | undefined,
  sources: ReadonlyMap<string, ManualMedia>,
): Promise<string | null> {
  const content = vaultContentFor(note);
  if (content === null) {
    return null;
  }
  const relativePath = `${targetFolderPath(target)}/${noteFileName(content.front, id)}`;
  await writeText(
    path.join(options.vaultDir, relativePath),
    serializeNoteForm({
      back: content.back,
      front: content.front,
      ...(id === undefined ? {} : { id }),
      model: note.model,
      tags: content.tags,
    }),
  );
  await copyMediaToVault(
    options.vaultDir,
    options.testsManualDir,
    target,
    note.media ?? [],
    sources,
  );
  return relativePath;
}

function noteIds(
  fixtures: ManualFixtures,
  ankiIds: ReadonlyMap<string, number>,
): Map<string, number> {
  const ids = new Map<string, number>();
  let vaultOnlyCounter = 0;
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      if (note.isUnexported === true) {
        continue;
      }
      if (hasAnkiSide(note)) {
        const ankiId = ankiIds.get(note.key);
        if (ankiId === undefined) {
          throw new Error(`note ${note.key} has no Anki id`);
        }
        ids.set(note.key, ankiId);
        continue;
      }
      ids.set(note.key, manualVaultOnlyNoteIdBase + vaultOnlyCounter);
      vaultOnlyCounter += 1;
    }
  }
  return ids;
}

async function writeVaultNotes(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  ankiSeed: AnkiSeed,
): Promise<Map<string, number>> {
  const sources = mediaByName(fixtures);
  const ids = noteIds(fixtures, ankiSeed.ids);
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      const id = note.isUnexported === true ? undefined : ids.get(note.key);
      if (note.isUnexported !== true && id === undefined) {
        throw new Error(`note ${note.key} has no id`);
      }
      await writeVaultNote(options, note, seedTarget(seed, note), id, sources);
    }
  }
  return ids;
}

async function recordFor(
  note: ManualNote,
  deck: string,
  id: number,
  ankiSeed: AnkiSeed,
): Promise<NoteLifecycleRecord> {
  const content = vaultContentFor(note);
  if (content === null) {
    throw new Error(`note ${note.key} needs a vault block for its record`);
  }
  const mod = ankiSeed.infosById.get(id)?.mod;
  if (mod === undefined) {
    throw new Error(`note ${note.key} has no Anki note for its record`);
  }
  const hashes = await noteHashes(note, content, ankiSeed.mediaBytes);
  return syncedCleanRecord({
    deck,
    hash: hashes.hash,
    mediaHash: hashes.mediaHash,
    mod,
  });
}

async function collectRecords(
  fixtures: ManualFixtures,
  ids: ReadonlyMap<string, number>,
  ankiSeed: AnkiSeed,
): Promise<Record<number, NoteLifecycleRecord>> {
  const records: Record<number, NoteLifecycleRecord> = {};
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      if (note.record !== "clean") {
        continue;
      }
      const id = ids.get(note.key);
      if (id === undefined) {
        throw new Error(`note ${note.key} has no id`);
      }
      records[id] = await recordFor(
        note,
        seedTarget(seed, note).deck,
        id,
        ankiSeed,
      );
    }
  }
  return records;
}

async function copyScenarioCard(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  scenario: ManualScenario,
): Promise<void> {
  const source = cardSourcePath(options.testsManualDir, scenario.id);
  if (!(await isFile(source))) {
    throw new Error(`missing the scenario card ${source}`);
  }
  await copyFileIfExists(
    source,
    path.join(options.vaultDir, cardTargetPath(fixtures, scenario)),
  );
}

async function copyCardsAndReadme(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
): Promise<void> {
  const readmeSource = readmeSourcePath(options.testsManualDir);
  const copied = await copyFileIfExists(
    readmeSource,
    path.join(options.vaultDir, readmeTargetPath(fixtures)),
  );
  if (!copied) {
    throw new Error(`missing the manual README at ${readmeSource}`);
  }
  for (const scenario of fixtures.scenarios) {
    await copyScenarioCard(options, fixtures, scenario);
  }
}

async function writeManualSettings(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  stored: StoredSettings,
  records: Record<number, NoteLifecycleRecord>,
): Promise<void> {
  const settings = preparedSettings(
    stored,
    {
      ankiConnectUrl: options.ankiConnectUrl ?? defaultAnkiConnectUrl,
      deckName: scopeDeckName(fixtures),
    },
    records,
  );
  await writeJson(settingsFile(options.vaultDir), settings);
}

export async function prepareTest(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
): Promise<PrepareReport> {
  await assertPluginInstalled(options.vaultDir);
  const stored = await readSettings(settingsFile(options.vaultDir));
  const anki = new AnkiConnect(options.ankiConnectUrl ?? defaultAnkiConnectUrl);
  await anki.version();

  await wipeVault(options.vaultDir);
  await cleanPluginRuntime(options.vaultDir);
  try {
    return await seedPreparedVault(anki, options, fixtures, stored);
  } catch (error) {
    const failure = new Error(
      `${describeError(error)}\n${partialPreparationHint}`,
    ) as Error & { cause: unknown };
    failure.cause = error;
    throw failure;
  }
}

async function seedPreparedVault(
  anki: AnkiConnect,
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  stored: StoredSettings,
): Promise<PrepareReport> {
  const decks = await recreateDecks(anki, fixtures);
  await removeFixtureMedia(anki);
  const ankiSeed = await seedAnki(anki, fixtures, options.testsManualDir);
  const ids = await writeVaultNotes(options, fixtures, ankiSeed);
  const records = await collectRecords(fixtures, ids, ankiSeed);
  await copyCardsAndReadme(options, fixtures);
  await writeManualSettings(options, fixtures, stored, records);

  const problems = [
    ...(await verifyPrepared({
      fixtures,
      ids,
      records,
      testsManualDir: options.testsManualDir,
      vaultDir: options.vaultDir,
    })),
    ...(await verifyIsolation({
      anki,
      fixtures,
      ids,
      testsManualDir: options.testsManualDir,
      vaultDir: options.vaultDir,
    })),
  ];
  if (problems.length > 0) {
    throw new Error(
      `manual preparation failed:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
  }

  return {
    decks: decks.length,
    media: fixtures.media.length,
    notes: ids.size,
    scenarios: fixtures.scenarios.map((scenario) => scenario.slug),
    seeds: fixtures.seeds.map((seed) => seed.id),
    vaultNotes: fixtures.seeds.reduce(
      (total, seed) =>
        total +
        seed.notes.filter((note) => vaultContentFor(note) !== null).length,
      0,
    ),
  };
}
