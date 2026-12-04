import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { builtInModels } from "src/services/anki/anki-models";
import { normalizeDeckName } from "src/conf/normalize-settings";
import { isDeckNameInScope } from "src/services/commands/sync/deck-scope";
import { deckFolder } from "src/services/vault/paths";
import fixtureData from "../fixtures/manual-notes.json";

const manualFixtureVersion = 3;
const manualSlugPattern = /^[a-z][a-z0-9-]*$/u;

export const fixtureMediaPattern = "manual-*";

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

type ManualNoteTarget = "outside" | "reference" | "scoped";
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
  key: string;
  media?: readonly string[];
  model: string;
  record: ManualRecord;
  target: ManualNoteTarget;
  twins?: readonly string[];
  vault?: ManualNoteContent | false;
}

export interface ManualScenario {
  id: string;
  notes: readonly ManualNote[];
  outside?: ManualTarget;
  reference: ManualTarget;
  scoped: ManualTarget;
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

interface ManualScenarioSource extends Omit<ManualScenario, "notes"> {
  notes: ManualNoteSource[];
}

interface ManualFixtureSource extends Omit<ManualFixtures, "scenarios"> {
  scenarios: ManualScenarioSource[];
}

const fixtureSource: ManualFixtureSource = fixtureData;

function fail(message: string): never {
  throw new Error(`manual fixtures: ${message}`);
}

function toNote(source: ManualNoteSource): ManualNote {
  const target = source.target;
  if (target !== "scoped" && target !== "reference" && target !== "outside") {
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
  const { anki, vault, ...rest } = source;
  return {
    ...rest,
    ...(anki === undefined ? {} : { anki: anki === false ? false : anki }),
    record,
    target,
    ...(vault === undefined ? {} : { vault: vault === false ? false : vault }),
  };
}

function toScenario(source: ManualScenarioSource): ManualScenario {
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
    scenarios: source.scenarios.map(toScenario),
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

function isOutsideRoot(candidate: string, root: string): boolean {
  return candidate !== root && !candidate.startsWith(`${root}/`);
}

export function scenarioTarget(
  scenario: ManualScenario,
  note: ManualNote,
): ManualTarget {
  if (note.target === "scoped") {
    return scenario.scoped;
  }
  if (note.target === "reference") {
    return scenario.reference;
  }
  if (scenario.outside === undefined) {
    fail(`scenario ${scenario.id} has no outside target for ${note.key}`);
  }
  return scenario.outside;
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
  for (const scenario of fixtures.scenarios) {
    targets.push(scenario.scoped, scenario.reference);
    if (scenario.outside !== undefined) {
      targets.push(scenario.outside);
    }
  }
  return targets;
}

export function manualDecks(fixtures: ManualFixtures): string[] {
  return [...new Set(allTargets(fixtures).flatMap((entry) => [entry.deck]))];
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
  slug: string;
}

function scenarioChoices(fixtures: ManualFixtures): ScenarioChoice[] {
  return fixtures.scenarios.map((scenario) => ({
    deck: scenario.scoped.deck,
    id: scenario.id,
    slug: scenario.slug,
  }));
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
    .map((choice) => `${choice.id} ${choice.slug} (${choice.deck})`)
    .join(", ");
  return new ManualUsageError(
    `unknown manual scenario "${selector}"; choose one of: ${choices}`,
  );
}

function mediaUsedBy(scenarios: readonly ManualScenario[]): Set<string> {
  return new Set(
    scenarios.flatMap((scenario) =>
      scenario.notes.flatMap((note) => note.media ?? []),
    ),
  );
}

function modelsUsedBy(scenarios: readonly ManualScenario[]): Set<string> {
  return new Set(
    scenarios.flatMap((scenario) => scenario.notes.map((note) => note.model)),
  );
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
  const media = mediaUsedBy(scenarios);
  const models = modelsUsedBy(scenarios);
  return {
    ...fixtures,
    media: fixtures.media.filter((entry) => media.has(entry.name)),
    models: fixtures.models.filter((entry) => models.has(entry.modelName)),
    scenarios,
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

function validateScenarioTargets(fixtures: ManualFixtures): void {
  const scenarioIds = new Set<string>();
  const slugs = new Set<string>();
  const folders = new Set<string>();
  const decks = new Set<string>();
  for (const entry of fixtures.scenarios) {
    if (scenarioIds.has(entry.id)) {
      fail(`scenario id ${entry.id} is used twice`);
    }
    scenarioIds.add(entry.id);
    if (!manualSlugPattern.test(entry.slug)) {
      fail(`scenario ${entry.id} has an invalid slug ${entry.slug}`);
    }
    if (slugs.has(entry.slug)) {
      fail(`slug ${entry.slug} is used twice`);
    }
    slugs.add(entry.slug);
    for (const targetEntry of [
      entry.scoped,
      entry.reference,
      ...(entry.outside === undefined ? [] : [entry.outside]),
    ]) {
      validateTarget(fixtures, targetEntry, folders, decks, entry);
    }
  }
}

function validateTarget(
  fixtures: ManualFixtures,
  targetEntry: ManualTarget,
  folders: Set<string>,
  decks: Set<string>,
  scenario: ManualScenario,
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
    isDeckNameInScope(targetEntry.deck, scenario.scoped.deck) &&
    targetEntry !== scenario.scoped
  ) {
    fail(
      `deck ${targetEntry.deck} is inside the scoped deck ${scenario.scoped.deck}`,
    );
  }
  const root = fixtureRoot(fixtures);
  if (targetEntry === scenario.outside && !isOutsideRoot(folder, root)) {
    fail(`outside folder ${folder} is not outside ${root}`);
  }
}

function validateNote(
  fixtures: ManualFixtures,
  scenario: ManualScenario,
  noteEntry: ManualNote,
  mediaNames: ReadonlySet<string>,
): void {
  const context = `scenario ${scenario.id} note ${noteEntry.key}`;
  if (noteEntry.target === "outside" && scenario.outside === undefined) {
    fail(`${context} targets an outside folder the scenario does not have`);
  }
  if (!isKnownModel(fixtures, noteEntry.model)) {
    fail(`${context} uses unknown model ${noteEntry.model}`);
  }
  const hasAnki = hasAnkiSide(noteEntry);
  const hasVault = hasVaultSide(noteEntry);
  if (!hasAnki && !hasVault) {
    fail(`${context} has neither an Anki note nor a vault block`);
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

function validateScenarioNotes(
  fixtures: ManualFixtures,
  mediaNames: ReadonlySet<string>,
): Set<string> {
  const keys = new Set<string>();
  for (const scenario of fixtures.scenarios) {
    for (const noteEntry of scenario.notes) {
      if (keys.has(noteEntry.key)) {
        fail(`note key ${noteEntry.key} is used twice`);
      }
      validateNote(fixtures, scenario, noteEntry, mediaNames);
      keys.add(noteEntry.key);
    }
  }
  return keys;
}

function validateTwin(
  note: ManualNote,
  scenarioKeys: ReadonlySet<string>,
  allKeys: ReadonlySet<string>,
): void {
  for (const twin of note.twins ?? []) {
    if (!allKeys.has(twin)) {
      fail(`note ${note.key} points at the missing twin ${twin}`);
    }
    if (!scenarioKeys.has(twin)) {
      fail(`note ${note.key} points at the twin ${twin} outside its scenario`);
    }
  }
}

function validateTwins(
  fixtures: ManualFixtures,
  allKeys: ReadonlySet<string>,
): void {
  for (const scenario of fixtures.scenarios) {
    const scenarioKeys = new Set(scenario.notes.map((note) => note.key));
    for (const note of scenario.notes) {
      validateTwin(note, scenarioKeys, allKeys);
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
  validateScenarioTargets(fixtures);
  validateTwins(fixtures, validateScenarioNotes(fixtures, mediaNames));
}

export function loadFixtures(testsManualDir: string): ManualFixtures {
  return toFixtures(fixtureSource, testsManualDir);
}
