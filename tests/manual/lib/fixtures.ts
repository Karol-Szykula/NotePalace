import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { builtInModels } from "src/services/anki/anki-models";
import { isDeckNameInScope } from "src/services/commands/sync/deck-scope";
import { deckFolder } from "src/services/vault/paths";
import fixtureData from "../fixtures/manual-notes.json";

const manualFixtureVersion = 1;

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
  folder?: string;
  root?: string;
}

type ManualNoteTarget = "outside" | "reference" | "scoped";
type ManualLedger = "clean" | "dirty" | "none";

export interface ManualNote {
  anki?: ManualAnkiSide | false;
  content: ManualNoteContent;
  key: string;
  ledger: ManualLedger;
  media?: readonly string[];
  model: string;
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
  defaultDeck: string;
  media: readonly ManualMedia[];
  models: readonly ManualModel[];
  rootFolder: string;
  scenarios: readonly ManualScenario[];
  version: number;
}

interface ManualNoteSource extends Omit<ManualNote, "ledger" | "target"> {
  ledger?: string;
  target: string;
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

function requireText(value: string, context: string): string {
  const text = value.trim();
  if (text === "") {
    fail(`${context} must be a non-empty string`);
  }
  return text;
}

function requirePath(value: string, context: string): string {
  const text = requireText(value, context).replace(/\/+$/u, "");
  if (text === "." || text.startsWith("/") || text.split("/").includes("..")) {
    fail(`${context} must be a relative path without ".."`);
  }
  return text;
}

function toNote(source: ManualNoteSource): ManualNote {
  const target = source.target;
  if (target !== "scoped" && target !== "reference" && target !== "outside") {
    fail(`note ${source.key} has an invalid target ${target}`);
  }
  const ledger = source.ledger ?? "none";
  if (ledger !== "clean" && ledger !== "dirty" && ledger !== "none") {
    fail(`note ${source.key} has an invalid ledger ${ledger}`);
  }
  return { ...source, ledger, target };
}

function toScenario(source: ManualScenarioSource): ManualScenario {
  return { ...source, notes: source.notes.map(toNote) };
}

function toFixtures(
  source: ManualFixtureSource,
  testsManualDir: string,
): ManualFixtures {
  const fixtures: ManualFixtures = {
    ...source,
    defaultDeck: requireText(source.defaultDeck, "defaultDeck"),
    rootFolder: requirePath(source.rootFolder, "rootFolder"),
    scenarios: source.scenarios.map(toScenario),
  };
  validateFixtures(fixtures, testsManualDir);
  return fixtures;
}

export function targetFolderPath(
  fixtures: ManualFixtures,
  entry: ManualTarget,
): string {
  if (entry.root !== undefined) {
    if (entry.folder === undefined) {
      fail(`outside target ${entry.deck} needs a folder`);
    }
    return `${entry.root}/${entry.folder}`;
  }
  return deckFolder(entry.deck, fixtures.rootFolder);
}

export function targetMediaFolder(
  fixtures: ManualFixtures,
  entry: ManualTarget,
): string {
  return `${targetFolderPath(fixtures, entry)}/attachments`;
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

export function managedFolders(fixtures: ManualFixtures): string[] {
  return [
    ...new Set(
      allTargets(fixtures).map((entry) => targetFolderPath(fixtures, entry)),
    ),
  ];
}

export function resetFolders(fixtures: ManualFixtures): string[] {
  const outside = fixtures.scenarios.flatMap((scenario) =>
    scenario.outside === undefined
      ? []
      : [targetFolderPath(fixtures, scenario.outside)],
  );
  return [fixtures.rootFolder, ...outside];
}

export function manualDecks(fixtures: ManualFixtures): string[] {
  return [...new Set(allTargets(fixtures).flatMap((entry) => [entry.deck]))];
}

export function mediaByName(
  fixtures: ManualFixtures,
): Map<string, ManualMedia> {
  return new Map(fixtures.media.map((entry) => [entry.name, entry]));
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
  fileName: "reference.md" | "scenario.md",
): string {
  return path.join(testsManualDir, "cards", scenarioId, fileName);
}

export function cardTargetPath(
  fixtures: ManualFixtures,
  scenario: ManualScenario,
  fileName: "reference.md" | "scenario.md",
): string {
  return `${targetFolderPath(
    fixtures,
    fileName === "scenario.md" ? scenario.scoped : scenario.reference,
  )}/${fileName}`;
}

export function readmeSourcePath(testsManualDir: string): string {
  return path.join(testsManualDir, "README.md");
}

export function readmeTargetPath(fixtures: ManualFixtures): string {
  return `${fixtures.rootFolder}/README.md`;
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
  const folders = new Set<string>();
  const decks = new Set<string>();
  const scopedDecks = new Set<string>();
  for (const entry of fixtures.scenarios) {
    if (scenarioIds.has(entry.id)) {
      fail(`scenario id ${entry.id} is used twice`);
    }
    scenarioIds.add(entry.id);
    scopedDecks.add(entry.scoped.deck);
    if (entry.outside !== undefined && entry.outside.root === undefined) {
      fail(`scenario ${entry.id} outside target needs a root`);
    }
    for (const targetEntry of [
      entry.scoped,
      entry.reference,
      ...(entry.outside === undefined ? [] : [entry.outside]),
    ]) {
      validateTarget(fixtures, targetEntry, folders, decks, entry);
    }
  }
  if (!scopedDecks.has(fixtures.defaultDeck)) {
    fail(`defaultDeck ${fixtures.defaultDeck} is not a scoped deck`);
  }
}

function validateTarget(
  fixtures: ManualFixtures,
  targetEntry: ManualTarget,
  folders: Set<string>,
  decks: Set<string>,
  scenario: ManualScenario,
): void {
  if (targetEntry.root === undefined) {
    if (targetEntry.folder !== undefined) {
      fail(
        `target ${targetEntry.deck} derives its folder from the deck inside ${fixtures.rootFolder}`,
      );
    }
  } else if (targetEntry.folder === undefined) {
    fail(`outside target ${targetEntry.deck} needs a folder`);
  }
  const folder = targetFolderPath(fixtures, targetEntry);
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
  if (
    targetEntry === scenario.outside &&
    !isOutsideRoot(folder, fixtures.rootFolder)
  ) {
    fail(`outside folder ${folder} is not outside ${fixtures.rootFolder}`);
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
  if (noteEntry.anki !== undefined && noteEntry.anki !== false) {
    for (const field of modelFields(fixtures, noteEntry.model)) {
      if (!(field in noteEntry.anki.fields)) {
        fail(`${context} is missing the Anki field ${field}`);
      }
    }
  }
  if (noteEntry.ledger !== "none" && !hasVault) {
    fail(`${context} needs a vault block for its ledger record`);
  }
  if (noteEntry.ledger === "dirty" && !hasAnki) {
    fail(`${context} needs an Anki note for a dirty ledger record`);
  }
  if (
    noteEntry.ledger === "clean" &&
    noteEntry.vault !== undefined &&
    noteEntry.vault !== false
  ) {
    fail(`${context} cannot override the vault content of a clean record`);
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
): Map<string, ManualNote> {
  const notesByKey = new Map<string, ManualNote>();
  for (const scenario of fixtures.scenarios) {
    for (const noteEntry of scenario.notes) {
      if (notesByKey.has(noteEntry.key)) {
        fail(`note key ${noteEntry.key} is used twice`);
      }
      validateNote(fixtures, scenario, noteEntry, mediaNames);
      notesByKey.set(noteEntry.key, noteEntry);
    }
  }
  return notesByKey;
}

function validateTwins(notesByKey: ReadonlyMap<string, ManualNote>): void {
  for (const noteEntry of notesByKey.values()) {
    for (const twin of noteEntry.twins ?? []) {
      if (!notesByKey.has(twin)) {
        fail(`note ${noteEntry.key} points at the missing twin ${twin}`);
      }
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
  validateTwins(validateScenarioNotes(fixtures, mediaNames));
}

export function loadFixtures(testsManualDir: string): ManualFixtures {
  return toFixtures(fixtureSource, testsManualDir);
}
