import path from "node:path";
import { AnkiConnect, type NewNote } from "../../helpers/anki-connect-client";
import {
  cardSourcePath,
  cardTargetPath,
  hasAnkiSide,
  isManualDeckName,
  loadFixtures,
  loadMediaBytes,
  manualDecks,
  managedFolders,
  mediaByName,
  mediaSourcePath,
  readmeSourcePath,
  readmeTargetPath,
  scenarioTarget,
  targetFolderPath,
  targetMediaFolder,
  vaultContentFor,
  type ManualFixtures,
  type ManualMedia,
  type ManualNote,
  type ManualScenario,
  type ManualTarget,
} from "./fixtures";
import { noteFileName, serializeNoteForm } from "./note-form";
import {
  assertPluginInstalled,
  cleanPluginRuntime,
  copyBinary,
  copyFileIfExists,
  ensureFolder,
  isFile,
  preparedSettings,
  readSettings,
  resolveAnkiConnectUrl,
  settingsFile,
  wipeVault,
  writeJson,
  writeText,
  type StoredSettings,
} from "./storage";
import { verifyPrepared } from "./verify";

const manualVaultOnlyNoteIdBase = 4_000_000_000_000;
const fixtureMediaPattern = "manual-*";

export interface ManualCommandOptions {
  ankiUrl?: string | undefined;
  testsManualDir: string;
  vaultDir: string;
}

export interface PrepareReport {
  decks: number;
  media: number;
  notes: number;
  vaultNotes: number;
}

interface PendingAnkiNote {
  key: string;
  note: ManualNote;
  target: ManualTarget;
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
  const existing = await anki.deckNames();
  const manual = existing.filter(isManualDeckName);
  if (manual.length > 0) {
    await anki.deleteDecks(manual);
  }
  const decks = manualDecks(fixtures);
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

async function seedAnki(
  anki: AnkiConnect,
  fixtures: ManualFixtures,
  testsManualDir: string,
): Promise<Map<string, number>> {
  await ensureModels(anki, fixtures);
  await storeMedia(anki, await loadMediaBytes(fixtures, testsManualDir));
  return await createAnkiNotes(anki, pendingAnkiNotes(fixtures));
}

async function prepareFolders(
  fixtures: ManualFixtures,
  vaultDir: string,
): Promise<void> {
  for (const folder of managedFolders(fixtures)) {
    await ensureFolder(path.join(vaultDir, folder));
  }
  await ensureFolder(
    path.dirname(path.join(vaultDir, readmeTargetPath(fixtures))),
  );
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
  await writeText(
    path.join(options.vaultDir, relativePath),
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

async function writeVaultNotes(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  ankiIds: ReadonlyMap<string, number>,
): Promise<Map<string, number>> {
  const sources = mediaByName(fixtures);
  const ids = noteIds(fixtures, ankiIds);
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
      const id = ids.get(note.key);
      if (id === undefined) {
        throw new Error(`note ${note.key} has no id`);
      }
      await writeVaultNote(
        options,
        fixtures,
        note,
        scenarioTarget(scenario, note),
        id,
        sources,
      );
    }
  }
  return ids;
}

async function copyScenarioCard(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  scenario: ManualScenario,
  fileName: "reference.md" | "scenario.md",
  isRequiredWithNotes: boolean,
): Promise<void> {
  const source = cardSourcePath(options.testsManualDir, scenario.id, fileName);
  if (!(await isFile(source))) {
    if (isRequiredWithNotes && scenario.notes.length > 0) {
      throw new Error(`missing the scenario card ${source}`);
    }
    return;
  }
  await copyFileIfExists(
    source,
    path.join(options.vaultDir, cardTargetPath(fixtures, scenario, fileName)),
  );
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

async function writeManualSettings(
  options: ManualCommandOptions,
  fixtures: ManualFixtures,
  ankiUrl: string,
  stored: StoredSettings,
): Promise<void> {
  const settings = preparedSettings(
    { ...stored, ankiConnectUrl: ankiUrl },
    {
      ankiDeck: fixtures.defaultDeck,
      rootFolder: fixtures.rootFolder,
    },
  );
  await writeJson(settingsFile(options.vaultDir), settings);
}

export async function prepareTest(
  options: ManualCommandOptions,
): Promise<PrepareReport> {
  const fixtures = loadFixtures(options.testsManualDir);
  await assertPluginInstalled(options.vaultDir);
  const stored = await readSettings(settingsFile(options.vaultDir));
  const ankiUrl = resolveAnkiConnectUrl(stored, options.ankiUrl);
  const anki = new AnkiConnect(ankiUrl);
  await anki.version();

  await wipeVault(options.vaultDir);
  await cleanPluginRuntime(options.vaultDir);
  const decks = await recreateDecks(anki, fixtures);
  await removeFixtureMedia(anki);
  const ankiIds = await seedAnki(anki, fixtures, options.testsManualDir);
  await prepareFolders(fixtures, options.vaultDir);
  const ids = await writeVaultNotes(options, fixtures, ankiIds);
  await copyCardsAndReadme(options, fixtures);
  await writeManualSettings(options, fixtures, ankiUrl, stored);

  const problems = await verifyPrepared({
    fixtures,
    ids,
    testsManualDir: options.testsManualDir,
    vaultDir: options.vaultDir,
  });
  if (problems.length > 0) {
    throw new Error(
      `manual preparation failed:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
  }

  return {
    decks: decks.length,
    media: fixtures.media.length,
    notes: ids.size,
    vaultNotes: fixtures.scenarios.reduce(
      (total, scenario) =>
        total +
        scenario.notes.filter((note) => vaultContentFor(note) !== null).length,
      0,
    ),
  };
}
