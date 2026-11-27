import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle-records";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { isRecord } from "src/conf/guards";
import {
  AnkiConnect,
  type NewNote,
  type NoteInfo,
} from "../../helpers/anki-connect-client";
import {
  cardSourcePath,
  cardTargetPath,
  hasAnkiSide,
  loadFixtures,
  loadMediaBytes,
  manualDecks,
  managedFolders,
  mediaByName,
  mediaSourcePath,
  readmeSourcePath,
  readmeTargetPath,
  resetFolders,
  scenarioTarget,
  targetFolderPath,
  targetMediaFolder,
  vaultContentFor,
  type ManualFixtures,
  type ManualMedia,
  type ManualNote,
  type ManualNoteContent,
  type ManualScenario,
  type ManualTarget,
} from "./fixtures";
import {
  hasNoteForm,
  noteFileName,
  noteHashes,
  serializeNoteForm,
} from "./note-form";
import {
  copyBinary,
  copyFileIfExists,
  ensureFolder,
  exists,
  isFile,
  manualStateVersion,
  mergeManualSettings,
  readSettings,
  readState,
  readTextOrNull,
  removeFile,
  removeGeneratedNotes,
  removeFolder,
  resolveAnkiConnectUrl,
  settingsFile,
  stateFile,
  writeJson,
  writeText,
  type ManualState,
  type ManualStateNote,
  type StoredSettings,
} from "./storage";

const manualVaultOnlyNoteIdBase = 4_000_000_000_000;

export interface ManualCommandOptions {
  ankiUrl?: string | undefined;
  testsManualDir: string;
  vaultDir: string;
}

export interface ManualSeedReport {
  decks: number;
  media: number;
  notes: number;
  records: number;
  vaultNotes: number;
}

interface PendingAnkiNote {
  key: string;
  note: ManualNote;
  target: ManualTarget;
}

interface AnkiSeed {
  ankiIds: Map<string, number>;
  infosById: Map<number, NoteInfo>;
  mediaBytes: Map<string, Buffer>;
}

interface VaultWrite {
  records: Record<number, NoteLifecycleRecord>;
  stateNotes: ManualStateNote[];
}

const newAnkiNoteOptions = { allowDuplicate: true };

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
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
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
        target: scenarioTarget(scenario, note),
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
  const decks = manualDecks(fixtures);
  const existing = new Set(await anki.deckNames());
  await anki.deleteDecks(decks.filter((deck) => existing.has(deck)));
  for (const deck of decks) {
    await anki.createDeck(deck);
  }
  return decks;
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

async function seedAnki(
  anki: AnkiConnect,
  fixtures: ManualFixtures,
  testsManualDir: string,
): Promise<AnkiSeed> {
  await ensureModels(anki, fixtures);
  const mediaBytes = await loadMediaBytes(fixtures, testsManualDir);
  await storeMedia(anki, mediaBytes);
  const pending = pendingAnkiNotes(fixtures);
  const ankiIds = await createAnkiNotes(anki, pending);
  const infos =
    ankiIds.size === 0 ? [] : await anki.notesInfo([...ankiIds.values()]);
  return {
    ankiIds,
    infosById: new Map(infos.map((info) => [info.noteId, info])),
    mediaBytes,
  };
}

async function prepareVault(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
): Promise<void> {
  for (const folder of managedFolders(fixtures)) {
    await removeGeneratedNotes(path.join(options.vaultDir, folder));
    await ensureFolder(path.join(options.vaultDir, folder));
  }
  await removeManualPacks(options.vaultDir, fixtures);
}

async function writeNote(
  vaultDir: string,
  relativePath: string,
  form: string,
): Promise<void> {
  const absolute = path.join(vaultDir, relativePath);
  if (await isFile(absolute)) {
    const existing = await readTextOrNull(absolute);
    if (existing !== null && !hasNoteForm(existing)) {
      throw new Error(
        `manual seed would overwrite the non-note file ${relativePath}`,
      );
    }
  } else if (await exists(absolute)) {
    throw new Error(`manual seed found a non-file at ${relativePath}`);
  }
  await writeText(absolute, form);
}

async function copyMediaToVault(
  vaultDir: string,
  fixtures: ManualFixtures,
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
      path.join(vaultDir, targetMediaFolder(fixtures, target), name),
    );
  }
}

async function writeVaultNote(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  note: ManualNote,
  target: ManualTarget,
  id: number,
  sources: ReadonlyMap<string, ManualMedia>,
): Promise<string | null> {
  const content = vaultContentFor(note);
  if (content === null) {
    return null;
  }
  const relativePath = `${targetFolderPath(fixtures, target)}/${noteFileName(content.front, id)}`;
  await writeNote(
    options.vaultDir,
    relativePath,
    serializeNoteForm({
      back: content.back,
      front: content.front,
      id,
      model: note.model,
      tags: content.tags,
    }),
  );
  await copyMediaToVault(
    options.vaultDir,
    fixtures,
    options.testsManualDir,
    target,
    note.media ?? [],
    sources,
  );
  return relativePath;
}

async function noteRecord(
  note: ManualNote,
  target: ManualTarget,
  mod: number,
  content: ManualNoteContent,
  mediaBytes: ReadonlyMap<string, Buffer>,
): Promise<NoteLifecycleRecord> {
  const hashes = await noteHashes(note, content, mediaBytes);
  return syncedCleanRecord({
    deck: target.deck,
    hash: hashes.hash,
    mediaHash: hashes.mediaHash,
    mod: note.ledger === "clean" ? mod : 0,
  });
}

function noteIds(
  fixtures: ManualFixtures,
  ankiIds: ReadonlyMap<string, number>,
): Map<string, number> {
  const ids = new Map<string, number>();
  let vaultOnlyCounter = 0;
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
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

async function recordFor(
  note: ManualNote,
  target: ManualTarget,
  info: NoteInfo | undefined,
  content: ManualNoteContent | null,
  mediaBytes: ReadonlyMap<string, Buffer>,
): Promise<NoteLifecycleRecord | undefined> {
  if (note.ledger === "none" || content === null) {
    return undefined;
  }
  return await noteRecord(note, target, info?.mod ?? 0, content, mediaBytes);
}

function stateNoteFor(
  note: ManualNote,
  id: number,
  info: NoteInfo | undefined,
  vaultPath: string | null,
  record: NoteLifecycleRecord | undefined,
): ManualStateNote {
  return {
    ...(info?.mod === undefined ? {} : { ankiMod: info.mod }),
    hasAnki: hasAnkiSide(note),
    hasVault: vaultPath !== null,
    id,
    key: note.key,
    media: note.media ?? [],
    path: vaultPath,
    ...(record === undefined ? {} : { record }),
  };
}

async function writeStateNote(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  note: ManualNote,
  target: ManualTarget,
  id: number,
  ankiSeed: AnkiSeed,
  sources: ReadonlyMap<string, ManualMedia>,
): Promise<ManualStateNote> {
  const hasAnki = hasAnkiSide(note);
  const info = hasAnki ? ankiSeed.infosById.get(id) : undefined;
  if (hasAnki && info === undefined) {
    throw new Error(`Anki returned no info for the note ${note.key}`);
  }
  const vaultPath = await writeVaultNote(
    options,
    fixtures,
    note,
    target,
    id,
    sources,
  );
  const content = vaultContentFor(note);
  if (note.ledger !== "none" && content === null) {
    throw new Error(`note ${note.key} needs a vault block for its record`);
  }
  const record = await recordFor(
    note,
    target,
    info,
    content,
    ankiSeed.mediaBytes,
  );
  return stateNoteFor(note, id, info, vaultPath, record);
}

async function writeNotesAndRecords(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  ankiSeed: AnkiSeed,
): Promise<VaultWrite> {
  const sources = mediaByName(fixtures);
  const ids = noteIds(fixtures, ankiSeed.ankiIds);
  const records: Record<number, NoteLifecycleRecord> = {};
  const stateNotes: ManualStateNote[] = [];
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
      const id = ids.get(note.key);
      if (id === undefined) {
        throw new Error(`note ${note.key} has no id`);
      }
      const stateNote = await writeStateNote(
        options,
        fixtures,
        note,
        scenarioTarget(scenario, note),
        id,
        ankiSeed,
        sources,
      );
      if (stateNote.record !== undefined) {
        records[id] = stateNote.record;
      }
      stateNotes.push(stateNote);
    }
  }
  return { records, stateNotes };
}

async function copyCardsAndReadme(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
): Promise<void> {
  const readmeSource = readmeSourcePath(options.testsManualDir);
  if (!(await isFile(readmeSource))) {
    throw new Error(`missing the manual README at ${readmeSource}`);
  }
  await copyFileIfExists(
    readmeSource,
    path.join(options.vaultDir, readmeTargetPath(fixtures)),
  );
  for (const scenario of fixtures.scenarios) {
    await copyScenarioCard(options, fixtures, scenario, "scenario.md", true);
    await copyScenarioCard(options, fixtures, scenario, "reference.md", false);
  }
}

async function copyScenarioCard(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  scenario: ManualScenario,
  fileName: "reference.md" | "scenario.md",
  isRequiredWithNotes: boolean,
): Promise<void> {
  const source = cardSourcePath(options.testsManualDir, scenario.id, fileName);
  const target = path.join(
    options.vaultDir,
    cardTargetPath(fixtures, scenario, fileName),
  );
  if (await isFile(target)) {
    await removeFile(target);
  }
  if (!(await isFile(source))) {
    if (isRequiredWithNotes && scenario.notes.length > 0) {
      throw new Error(`missing the scenario card ${source}`);
    }
    return;
  }
  await copyFileIfExists(source, target);
}

async function packModelName(file: string): Promise<string | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, "utf8"));
    return isRecord(parsed) && typeof parsed["modelName"] === "string"
      ? parsed["modelName"]
      : null;
  } catch {
    return null;
  }
}

async function removeManualPacks(
  vaultDir: string,
  fixtures: ManualFixtures,
): Promise<void> {
  const folder = path.join(
    vaultDir,
    ".obsidian",
    "plugins",
    "notepalace",
    "packs",
  );
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return;
    }
    throw error;
  }
  const models = new Set(fixtures.models.map((model) => model.modelName));
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) {
      continue;
    }
    const file = path.join(folder, entry.name);
    const modelName = await packModelName(file);
    if (modelName !== null && models.has(modelName)) {
      await removeFile(file);
    }
  }
}

function previousStateFor(
  state: ManualState | null,
  vaultDir: string,
): ManualState | null {
  return state !== null && state.vault === path.resolve(vaultDir)
    ? state
    : null;
}

async function writeManualSettings(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  decks: readonly string[],
  previous: ManualState | null,
  records: Record<number, NoteLifecycleRecord>,
  stored: StoredSettings,
): Promise<string[]> {
  const manualNoteIds = new Set((previous?.notes ?? []).map((note) => note.id));
  const merged = mergeManualSettings({
    ankiDeck: fixtures.defaultDeck,
    manualDecks: new Set(decks),
    manualNoteIds,
    records,
    rootFolder: fixtures.rootFolder,
    stored,
  });
  await writeJson(settingsFile(options.vaultDir), merged.next);
  return merged.preservedRecordIds;
}

async function writeManualState(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  decks: readonly string[],
  notes: readonly ManualStateNote[],
  preservedRecordIds: readonly string[],
): Promise<void> {
  await writeJson(stateFile(options.vaultDir), {
    decks,
    folders: managedFolders(fixtures),
    notes,
    preservedRecordIds,
    settings: {
      ankiDeck: fixtures.defaultDeck,
      rootFolder: fixtures.rootFolder,
    },
    vault: path.resolve(options.vaultDir),
    version: manualStateVersion,
  });
}

interface SeedContext {
  fixtures: ManualFixtures;
  previous: ManualState | null;
  stored: StoredSettings;
}

async function loadSeedContext(
  options: ManualCommandOptions,
): Promise<SeedContext> {
  return {
    fixtures: loadFixtures(options.testsManualDir),
    previous: previousStateFor(
      await readState(options.vaultDir),
      options.vaultDir,
    ),
    stored: await readSettings(settingsFile(options.vaultDir)),
  };
}

async function connectAnki(
  options: ManualCommandOptions,
  stored: StoredSettings,
): Promise<AnkiConnect> {
  const anki = new AnkiConnect(resolveAnkiConnectUrl(stored, options.ankiUrl));
  await anki.version();
  return anki;
}

async function seedWithContext(
  options: ManualCommandOptions,
  context: SeedContext,
  anki: AnkiConnect,
): Promise<ManualSeedReport> {
  const { fixtures, previous, stored } = context;
  await prepareVault(options, fixtures);
  const decks = await recreateDecks(anki, fixtures);
  const ankiSeed = await seedAnki(anki, fixtures, options.testsManualDir);
  await copyCardsAndReadme(options, fixtures);
  const { records, stateNotes } = await writeNotesAndRecords(
    options,
    fixtures,
    ankiSeed,
  );
  const preservedRecordIds = await writeManualSettings(
    options,
    fixtures,
    decks,
    previous,
    records,
    stored,
  );
  await writeManualState(
    options,
    fixtures,
    decks,
    stateNotes,
    preservedRecordIds,
  );

  return {
    decks: decks.length,
    media: fixtures.media.length,
    notes: stateNotes.length,
    records: Object.keys(records).length,
    vaultNotes: stateNotes.filter((note) => note.hasVault).length,
  };
}

export async function seedManual(
  options: ManualCommandOptions,
): Promise<ManualSeedReport> {
  const context = await loadSeedContext(options);
  const anki = await connectAnki(options, context.stored);
  return await seedWithContext(options, context, anki);
}

export async function resetManual(
  options: ManualCommandOptions,
): Promise<ManualSeedReport> {
  const context = await loadSeedContext(options);
  const anki = await connectAnki(options, context.stored);
  for (const folder of resetFolders(context.fixtures)) {
    await removeFolder(path.join(options.vaultDir, folder));
  }
  return await seedWithContext(options, context, anki);
}
