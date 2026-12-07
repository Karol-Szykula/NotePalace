import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { builtInModels } from "src/services/anki/anki-models";
import { normalizeDeckName } from "src/conf/normalize-settings";
import { isDeckNameInScope } from "src/services/commands/sync/deck-scope";
import { deckFolder } from "src/services/vault/paths";
import fixtureData from "../fixtures/manual-notes.json";

const manualFixtureVersion = 6;
const manualSlugPattern = /^[a-z][a-z0-9-]*$/u;

export const fixtureMediaPattern = "manual-*";
export const defaultAnkiDeckName = "Default";

export interface ManualNoteContent {
  back: string;
  front: string;
  tags: string;
}

interface ManualAnkiSide {
  fields: Record<string, string>;
  tags: readonly string[];
}

export interface ManualTarget {
  deck: string;
}

type ManualNoteTarget = "reference" | "scoped";
type ManualRecord = "clean" | "none";

export function isFixtureDeckName(
  name: string,
  roots: readonly string[],
): boolean {
  return roots.some((root) => name === root || name.startsWith(`${root}::`));
}

export interface ManualNote {
  anki?: ManualAnkiSide | false;
  content: ManualNoteContent;
  isUnexported?: boolean;
  key: string;
  media?: readonly string[];
  model: string;
  record: ManualRecord;
  target: ManualNoteTarget;
  twins?: readonly string[];
  vault?: ManualNoteContent | false;
}

export interface ManualSeed {
  id: string;
  notes: readonly ManualNote[];
  reference: ManualTarget;
  scoped: ManualTarget;
}

export interface ManualScenario {
  id: string;
  seed: string;
  slug: string;
}

interface ManualModel {
  cardTemplates: readonly { Back: string; Front: string; Name: string }[];
  css: string;
  inOrderFields: readonly string[];
  isCloze: boolean;
  modelName: string;
}

export interface ManualMedia {
  name: string;
  source: string;
}

export interface ManualFixtures {
  deckName: string;
  media: readonly ManualMedia[];
  models: readonly ManualModel[];
  scenarios: readonly ManualScenario[];
  seeds: readonly ManualSeed[];
  version: number;
}

interface ManualNoteSource extends Omit<
  ManualNote,
  "anki" | "record" | "target" | "vault"
> {
  anki?: ManualAnkiSide | boolean;
  record?: string;
  target: string;
  vault?: ManualNoteContent | boolean;
}

interface ManualSeedSource extends Omit<ManualSeed, "notes"> {
  notes: ManualNoteSource[];
}

interface ManualFixtureSource extends Omit<
  ManualFixtures,
  "scenarios" | "seeds"
> {
  scenarios: ManualScenario[];
  seeds: ManualSeedSource[];
}

const fixtureSource: ManualFixtureSource = fixtureData;

function fail(message: string): never {
  throw new Error(`manual fixtures: ${message}`);
}

function toNote(source: ManualNoteSource): ManualNote {
  const target = source.target;
  if (target !== "scoped" && target !== "reference") {
    fail(`note ${source.key} has an invalid target ${target}`);
  }
  const record = source.record ?? "none";
  if (record !== "clean" && record !== "none") {
    fail(`note ${source.key} has an invalid record ${record}`);
  }
  if (source.anki === true) {
    fail(`note ${source.key} anki must be false or an object`);
  }
  if (source.vault === true) {
    fail(`note ${source.key} vault must be false or an object`);
  }
  if (
    source.isUnexported !== undefined &&
    typeof source.isUnexported !== "boolean"
  ) {
    fail(`note ${source.key} isUnexported must be a boolean`);
  }
  const { anki, vault, ...rest } = source;
  return {
    ...rest,
    ...(anki === undefined ? {} : { anki: anki === false ? false : anki }),
    record,
    target,
    ...(vault === undefined ? {} : { vault: vault === false ? false : vault }),
  };
}

function toSeed(source: ManualSeedSource): ManualSeed {
  return { ...source, notes: source.notes.map(toNote) };
}

function toFixtures(
  source: ManualFixtureSource,
  testsManualDir: string,
): ManualFixtures {
  const deckName = normalizeDeckName(source.deckName);
  if (deckName === "") {
    fail("deckName must name the deck the sync runs on");
  }
  const fixtures: ManualFixtures = {
    ...source,
    deckName,
    scenarios: source.scenarios,
    seeds: source.seeds.map(toSeed),
  };
  validateFixtures(fixtures, testsManualDir);
  return fixtures;
}

function fixtureRoot(fixtures: ManualFixtures): string {
  return deckFolder(fixtures.deckName);
}

export function targetFolderPath(entry: ManualTarget): string {
  return deckFolder(entry.deck);
}

export function targetMediaFolder(entry: ManualTarget): string {
  return `${targetFolderPath(entry)}/attachments`;
}

export function seedTarget(seed: ManualSeed, note: ManualNote): ManualTarget {
  return note.target === "scoped" ? seed.scoped : seed.reference;
}

export function vaultContentFor(note: ManualNote): ManualNoteContent | null {
  if (note.vault === false) {
    return null;
  }
  return note.vault ?? note.content;
}

export function hasAnkiSide(note: ManualNote): boolean {
  return note.anki !== undefined && note.anki !== false;
}

function hasVaultSide(note: ManualNote): boolean {
  return note.vault !== false;
}

function allTargets(fixtures: ManualFixtures): ManualTarget[] {
  const targets: ManualTarget[] = [];
  for (const seed of fixtures.seeds) {
    targets.push(seed.scoped, seed.reference);
  }
  return targets;
}

export function manualDecks(fixtures: ManualFixtures): string[] {
  return [...new Set(allTargets(fixtures).flatMap((entry) => [entry.deck]))];
}

export function seededDecks(fixtures: ManualFixtures): string[] {
  const decks = new Set<string>();
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      if (hasAnkiSide(note)) {
        decks.add(seedTarget(seed, note).deck);
      }
    }
  }
  return [...decks];
}

export function seededDeckRoots(fixtures: ManualFixtures): string[] {
  return [
    ...new Set(
      seededDecks(fixtures).map((deck) => deck.split("::")[0] ?? deck),
    ),
  ];
}

export function fixtureDeckRoots(fixtures: ManualFixtures): string[] {
  return [
    ...new Set(
      manualDecks(fixtures).map((deck) => deck.split("::")[0] ?? deck),
    ),
  ];
}

export function mediaByName(
  fixtures: ManualFixtures,
): Map<string, ManualMedia> {
  return new Map(fixtures.media.map((entry) => [entry.name, entry]));
}

interface ScenarioChoice {
  deck: string;
  id: string;
  seed: string;
  slug: string;
}

function seedFor(
  scenario: ManualScenario,
  fixtures: ManualFixtures,
): ManualSeed {
  const seed = fixtures.seeds.find((entry) => entry.id === scenario.seed);
  if (seed === undefined) {
    fail(
      `scenario ${scenario.id} references the missing seed ${scenario.seed}`,
    );
  }
  return seed;
}

function scenarioChoices(fixtures: ManualFixtures): ScenarioChoice[] {
  return fixtures.scenarios.map((scenario) => {
    const seed = seedFor(scenario, fixtures);
    return {
      deck: seed.scoped.deck,
      id: scenario.id,
      seed: seed.id,
      slug: scenario.slug,
    };
  });
}

export function scopeDeckName(fixtures: ManualFixtures): string {
  return fixtures.deckName;
}

function matchesSelector(scenario: ManualScenario, selector: string): boolean {
  return (
    scenario.slug === selector ||
    scenario.id === selector ||
    scenario.id === selector.padStart(2, "0")
  );
}

export class ManualUsageError extends Error {}

function unknownScenario(selector: string, fixtures: ManualFixtures): Error {
  const choices = scenarioChoices(fixtures)
    .map(
      (choice) =>
        `${choice.id} ${choice.slug} (seed ${choice.seed}, ${choice.deck})`,
    )
    .join(", ");
  return new ManualUsageError(
    `unknown manual scenario "${selector}"; choose one of: ${choices}`,
  );
}

function mediaUsedBy(seeds: readonly ManualSeed[]): Set<string> {
  return new Set(
    seeds.flatMap((seed) => seed.notes.flatMap((note) => note.media ?? [])),
  );
}

export function ankiMediaNames(fixtures: ManualFixtures): string[] {
  const names = new Set<string>();
  for (const seed of fixtures.seeds) {
    for (const note of seed.notes) {
      if (hasAnkiSide(note)) {
        for (const name of note.media ?? []) {
          names.add(name);
        }
      }
    }
  }
  return [...names];
}

function modelsUsedBy(seeds: readonly ManualSeed[]): Set<string> {
  return new Set(seeds.flatMap((seed) => seed.notes.map((note) => note.model)));
}

export function selectFixtures(
  fixtures: ManualFixtures,
  selector?: string,
): ManualFixtures {
  const wanted = selector?.trim().toLowerCase() ?? "";
  if (wanted === "") {
    return fixtures;
  }
  const scenarios = fixtures.scenarios.filter((scenario) =>
    matchesSelector(scenario, wanted),
  );
  if (scenarios.length !== 1) {
    throw unknownScenario(wanted, fixtures);
  }
  const scenario = scenarios[0];
  if (scenario === undefined) {
    throw unknownScenario(wanted, fixtures);
  }
  const seeds = [seedFor(scenario, fixtures)];
  const media = mediaUsedBy(seeds);
  const models = modelsUsedBy(seeds);
  return {
    ...fixtures,
    media: fixtures.media.filter((entry) => media.has(entry.name)),
    models: fixtures.models.filter((entry) => models.has(entry.modelName)),
    scenarios,
    seeds,
  };
}

export function existingScenarioCards(
  testsManualDir: string,
  fixtures: ManualFixtures,
): string[] {
  const targets: string[] = [];
  for (const scenario of fixtures.scenarios) {
    if (existsSync(cardSourcePath(testsManualDir, scenario.id))) {
      targets.push(cardTargetPath(fixtures, scenario));
    }
  }
  return targets;
}

function modelFields(
  fixtures: ManualFixtures,
  modelName: string,
): readonly string[] {
  const declared = fixtures.models.find(
    (entry) => entry.modelName === modelName,
  );
  if (declared !== undefined) {
    return declared.inOrderFields;
  }
  return (
    builtInModels.find((entry) => entry.modelName === modelName)
      ?.inOrderFields ?? []
  );
}

function isKnownModel(fixtures: ManualFixtures, modelName: string): boolean {
  return modelFields(fixtures, modelName).length > 0;
}

export function mediaNameForReference(reference: string): string {
  const parts = reference.split("/");
  return parts[parts.length - 1] ?? reference;
}

function mediaNamesIn(text: string): Set<string> {
  const names = new Set<string>();
  const patterns = [
    /!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g,
    /!\[[^\]]*\]\(<?([^)>]+)>?\)/g,
    /<img[^>]*src="([^"]+)"[^>]*>/g,
    /\[sound:([^\]]+)\]/g,
  ];
  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const reference = match[1];
      if (reference !== undefined) {
        names.add(mediaNameForReference(reference));
      }
    }
  }
  return names;
}

export function mediaInContent(
  entry: ManualNoteContent,
  declared: readonly string[],
): string[] {
  const names = mediaNamesIn(`${entry.front}\n${entry.back}`);
  return declared.filter((name) => names.has(name));
}

export function cardSourcePath(
  testsManualDir: string,
  scenarioId: string,
): string {
  return path.join(testsManualDir, "cards", scenarioId, "scenario.md");
}

export function cardTargetPath(
  fixtures: ManualFixtures,
  scenario: ManualScenario,
): string {
  return `${fixtureRoot(fixtures)}/${scenario.id}-${scenario.slug}.md`;
}

export function readmeSourcePath(testsManualDir: string): string {
  return path.join(testsManualDir, "README.md");
}

export function readmeTargetPath(fixtures: ManualFixtures): string {
  return `${fixtureRoot(fixtures)}/README.md`;
}

export function mediaSourcePath(
  testsManualDir: string,
  entry: { source: string },
): string {
  return path.join(testsManualDir, entry.source);
}

export async function loadMediaBytes(
  fixtures: ManualFixtures,
  testsManualDir: string,
): Promise<Map<string, Buffer>> {
  const bytes = new Map<string, Buffer>();
  for (const entry of fixtures.media) {
    bytes.set(
      entry.name,
      await readFile(mediaSourcePath(testsManualDir, entry)),
    );
  }
  return bytes;
}

function validateVersion(fixtures: ManualFixtures): void {
  if (fixtures.version !== manualFixtureVersion) {
    fail(
      `version ${String(fixtures.version)} is not supported; expected ${String(manualFixtureVersion)}`,
    );
  }
  if (fixtures.seeds.length === 0) {
    fail("at least one seed is required");
  }
  if (fixtures.scenarios.length === 0) {
    fail("at least one scenario is required");
  }
}

function validateModels(models: readonly ManualModel[]): void {
  const names = new Set<string>();
  for (const entry of models) {
    if (names.has(entry.modelName)) {
      fail(`model ${entry.modelName} is declared twice`);
    }
    if (
      builtInModels.some((builtIn) => builtIn.modelName === entry.modelName)
    ) {
      fail(`model ${entry.modelName} is built in and must not be declared`);
    }
    if (entry.inOrderFields.length === 0) {
      fail(`model ${entry.modelName} has no fields`);
    }
    if (entry.cardTemplates.length === 0) {
      fail(`model ${entry.modelName} has no card templates`);
    }
    names.add(entry.modelName);
  }
}

function validateMedia(
  media: readonly ManualMedia[],
  testsManualDir: string,
): Set<string> {
  const names = new Set<string>();
  for (const entry of media) {
    if (names.has(entry.name)) {
      fail(`media ${entry.name} is declared twice`);
    }
    const source = mediaSourcePath(testsManualDir, entry);
    if (!existsSync(source)) {
      fail(`media source ${entry.source} does not exist`);
    }
    const info = statSync(source);
    if (!info.isFile()) {
      fail(`media source ${entry.source} is not a file`);
    }
    if (info.size === 0) {
      fail(`media source ${entry.source} is empty`);
    }
    names.add(entry.name);
  }
  return names;
}

function validateSeeds(fixtures: ManualFixtures): void {
  const seedIds = new Set<string>();
  const folders = new Set<string>();
  const decks = new Set<string>();
  for (const seed of fixtures.seeds) {
    if (seedIds.has(seed.id)) {
      fail(`seed id ${seed.id} is used twice`);
    }
    seedIds.add(seed.id);
    if (seed.notes.length === 0) {
      fail(`seed ${seed.id} has no notes`);
    }
    for (const targetEntry of [seed.scoped, seed.reference]) {
      validateTarget(targetEntry, folders, decks, seed);
    }
  }
}

function validateScenarios(fixtures: ManualFixtures): void {
  const scenarioIds = new Set<string>();
  const slugs = new Set<string>();
  for (const scenario of fixtures.scenarios) {
    if (scenarioIds.has(scenario.id)) {
      fail(`scenario id ${scenario.id} is used twice`);
    }
    scenarioIds.add(scenario.id);
    if (!manualSlugPattern.test(scenario.slug)) {
      fail(`scenario ${scenario.id} has an invalid slug ${scenario.slug}`);
    }
    if (slugs.has(scenario.slug)) {
      fail(`slug ${scenario.slug} is used twice`);
    }
    slugs.add(scenario.slug);
    seedFor(scenario, fixtures);
  }
}

function validateTarget(
  targetEntry: ManualTarget,
  folders: Set<string>,
  decks: Set<string>,
  seed: ManualSeed,
): void {
  const folder = targetFolderPath(targetEntry);
  if (folders.has(folder)) {
    fail(`folder ${folder} is used twice`);
  }
  if (decks.has(targetEntry.deck)) {
    fail(`deck ${targetEntry.deck} is used twice`);
  }
  folders.add(folder);
  decks.add(targetEntry.deck);
  if (
    isDeckNameInScope(targetEntry.deck, seed.scoped.deck) &&
    targetEntry !== seed.scoped
  ) {
    fail(
      `deck ${targetEntry.deck} is inside the scoped deck ${seed.scoped.deck}`,
    );
  }
}

function validateNote(
  fixtures: ManualFixtures,
  seed: ManualSeed,
  noteEntry: ManualNote,
  mediaNames: ReadonlySet<string>,
): void {
  const context = `seed ${seed.id} note ${noteEntry.key}`;
  if (!isKnownModel(fixtures, noteEntry.model)) {
    fail(`${context} uses unknown model ${noteEntry.model}`);
  }
  const hasAnki = hasAnkiSide(noteEntry);
  const hasVault = hasVaultSide(noteEntry);
  if (!hasAnki && !hasVault) {
    fail(`${context} has neither an Anki note nor a vault block`);
  }
  if (noteEntry.isUnexported === true) {
    if (hasAnki) {
      fail(`${context} is unexported but has an Anki note`);
    }
    if (noteEntry.record !== "none") {
      fail(`${context} is unexported and needs record none`);
    }
    if (!hasVault) {
      fail(`${context} is unexported and needs a vault block`);
    }
  }
  if (noteEntry.record === "clean" && !hasVault) {
    fail(`${context} needs a vault block for its clean record`);
  }
  if (noteEntry.record === "clean" && !hasAnki) {
    fail(`${context} needs an Anki note for its clean record`);
  }
  if (noteEntry.anki !== undefined && noteEntry.anki !== false) {
    for (const field of modelFields(fixtures, noteEntry.model)) {
      if (!(field in noteEntry.anki.fields)) {
        fail(`${context} is missing the Anki field ${field}`);
      }
    }
  }
  for (const name of noteEntry.media ?? []) {
    if (!mediaNames.has(name)) {
      fail(`${context} references unknown media ${name}`);
    }
  }
  for (const twin of noteEntry.twins ?? []) {
    if (twin === noteEntry.key) {
      fail(`${context} cannot point at itself`);
    }
  }
}

function validateSeedNotes(
  fixtures: ManualFixtures,
  mediaNames: ReadonlySet<string>,
): Set<string> {
  const keys = new Set<string>();
  for (const seed of fixtures.seeds) {
    for (const noteEntry of seed.notes) {
      if (keys.has(noteEntry.key)) {
        fail(`note key ${noteEntry.key} is used twice`);
      }
      validateNote(fixtures, seed, noteEntry, mediaNames);
      keys.add(noteEntry.key);
    }
  }
  return keys;
}

function validateTwin(
  note: ManualNote,
  seedKeys: ReadonlySet<string>,
  allKeys: ReadonlySet<string>,
): void {
  for (const twin of note.twins ?? []) {
    if (!allKeys.has(twin)) {
      fail(`note ${note.key} points at the missing twin ${twin}`);
    }
    if (!seedKeys.has(twin)) {
      fail(`note ${note.key} points at the twin ${twin} outside its seed`);
    }
  }
}

function validateTwins(
  fixtures: ManualFixtures,
  allKeys: ReadonlySet<string>,
): void {
  for (const seed of fixtures.seeds) {
    const seedKeys = new Set(seed.notes.map((note) => note.key));
    for (const note of seed.notes) {
      validateTwin(note, seedKeys, allKeys);
    }
  }
}

function validateFixtures(
  fixtures: ManualFixtures,
  testsManualDir: string,
): void {
  validateVersion(fixtures);
  validateModels(fixtures.models);
  const mediaNames = validateMedia(fixtures.media, testsManualDir);
  validateSeeds(fixtures);
  validateScenarios(fixtures);
  validateTwins(fixtures, validateSeedNotes(fixtures, mediaNames));
}

export function loadFixtures(testsManualDir: string): ManualFixtures {
  return toFixtures(fixtureSource, testsManualDir);
}
