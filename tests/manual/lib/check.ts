import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  cardSourcePath,
  cardTargetPath,
  loadFixtures,
  managedFolders,
  manualDecks,
  mediaByName,
  mediaNameForReference,
  mediaSourcePath,
  readmeSourcePath,
  readmeTargetPath,
  scenarioTarget,
  targetMediaFolder,
  vaultContentFor,
  type ManualFixtures,
  type ManualNote,
  type ManualNoteContent,
  type ManualScenario,
  type ManualTarget,
} from "./fixtures";
import { parseNoteForms } from "./note-form";
import {
  isFile,
  isFolder,
  readSettings,
  readState,
  readTextOrNull,
  settingsFile,
  type ManualState,
  type ManualStateNote,
  type StoredSettings,
} from "./storage";

export interface ManualCheckOptions {
  testsManualDir: string;
  vaultDir: string;
}

export interface ManualCheckReport {
  decks: number;
  notes: number;
  problems: string[];
  scenarios: number;
}

function isSameSet(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const values = new Set(right);
  return left.every((value) => values.has(value));
}

function decodeLink(link: string): string {
  try {
    return decodeURIComponent(link);
  } catch {
    return link;
  }
}

async function textFile(file: string): Promise<string | null> {
  if (!(await isFile(file))) {
    return null;
  }
  return await readTextOrNull(file).catch(() => null);
}

function localLinks(source: string): string[] {
  const links: string[] = [];
  const pattern = /\[[^\]]*\]\((<[^>]+>|[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const raw = match[1] ?? "";
    const target = raw.startsWith("<") ? raw.slice(1, -1) : raw;
    if (
      target === "" ||
      target.startsWith("#") ||
      target.startsWith("/") ||
      /^[a-z][a-z0-9+.-]*:/i.test(target)
    ) {
      continue;
    }
    links.push(target);
  }
  return links;
}

function mediaTokenFor(
  reference: string,
  entries: ReadonlyMap<string, { source: string }>,
): string | null {
  const name = mediaNameForReference(reference);
  const media = entries.get(name);
  return media === undefined ? null : `{{media:${media.source}}}`;
}

function normalizedMediaText(
  text: string,
  entries: ReadonlyMap<string, { source: string }>,
): string {
  return text
    .replace(
      /!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g,
      (full: string, reference: string) =>
        mediaTokenFor(reference, entries) ?? full,
    )
    .replace(
      /!\[[^\]]*\]\(<?([^)>]+)>?\)/g,
      (full: string, reference: string) =>
        mediaTokenFor(reference, entries) ?? full,
    )
    .replace(
      /<img[^>]*src="([^"]+)"[^>]*>/g,
      (full: string, reference: string) =>
        mediaTokenFor(reference, entries) ?? full,
    );
}

function sameTwinContent(
  left: ManualNoteContent,
  right: ManualNoteContent,
  entries: ReadonlyMap<string, { source: string }>,
): boolean {
  return (
    normalizedMediaText(left.front, entries) ===
      normalizedMediaText(right.front, entries) &&
    normalizedMediaText(left.back, entries) ===
      normalizedMediaText(right.back, entries) &&
    left.tags === right.tags
  );
}

function noteIndex(
  fixtures: ManualFixtures,
): Map<string, { note: ManualNote; scenario: ManualScenario }> {
  const index = new Map<
    string,
    { note: ManualNote; scenario: ManualScenario }
  >();
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
      index.set(note.key, { note, scenario });
    }
  }
  return index;
}

function checkTwins(
  fixtures: ManualFixtures,
  entries: ReadonlyMap<string, { source: string }>,
  problems: string[],
): void {
  const notes = noteIndex(fixtures);
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
      for (const twinKey of note.twins ?? []) {
        const twin = notes.get(twinKey);
        if (twin === undefined) {
          throw new Error(`validated twin ${twinKey} is missing`);
        }
        if (note.model !== twin.note.model) {
          problems.push(
            `note ${note.key} and twin ${twinKey} use different models`,
          );
        }
        if (!sameTwinContent(note.content, twin.note.content, entries)) {
          problems.push(
            `note ${note.key} and twin ${twinKey} have different content`,
          );
        }
      }
    }
  }
}

async function checkVaultForm(
  options: ManualCheckOptions,
  stateNote: ManualStateNote,
  note: ManualNote,
  problems: string[],
): Promise<boolean> {
  const vault = vaultContentFor(note);
  if (vault === null) {
    if (stateNote.path !== null) {
      problems.push(
        `note ${note.key} has no vault block but the seed wrote ${stateNote.path}`,
      );
    }
    return false;
  }
  if (stateNote.path === null) {
    problems.push(`note ${note.key} has a vault block but no seeded path`);
    return false;
  }
  const content = await textFile(path.join(options.vaultDir, stateNote.path));
  if (content === null) {
    problems.push(`note ${note.key} is missing at ${stateNote.path}`);
    return false;
  }
  let forms;
  try {
    forms = parseNoteForms(content);
  } catch (error) {
    problems.push(
      `note ${note.key} does not parse: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
  if (forms.length !== 1) {
    problems.push(`note ${note.key} has ${String(forms.length)} note forms`);
    return false;
  }
  const form = forms[0];
  if (form === undefined) {
    return false;
  }
  if (
    form.id !== stateNote.id ||
    form.front !== vault.front ||
    form.back !== vault.back ||
    form.tags !== vault.tags ||
    form.model !== note.model
  ) {
    problems.push(`note ${note.key} does not match the seeded block`);
  }
  return true;
}

async function checkVaultMedia(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  note: ManualNote,
  target: ManualTarget,
  media: ReadonlyMap<string, { source: string }>,
  problems: string[],
): Promise<void> {
  for (const name of note.media ?? []) {
    const source = media.get(name);
    if (source === undefined) {
      continue;
    }
    const written = await readFile(
      path.join(options.vaultDir, targetMediaFolder(fixtures, target), name),
    ).catch(() => null);
    const expected = await readFile(
      mediaSourcePath(options.testsManualDir, source),
    );
    if (written?.equals(expected) !== true) {
      problems.push(`media ${name} for ${note.key} is missing or differs`);
    }
  }
}

async function checkVaultNote(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  stateNote: ManualStateNote,
  note: ManualNote,
  target: ManualTarget,
  media: ReadonlyMap<string, { source: string }>,
  problems: string[],
): Promise<void> {
  const isFormValid = await checkVaultForm(options, stateNote, note, problems);
  if (!isFormValid) {
    return;
  }
  await checkVaultMedia(options, fixtures, note, target, media, problems);
}

async function checkReadme(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  problems: string[],
): Promise<string> {
  const source = await textFile(readmeSourcePath(options.testsManualDir));
  const target = await textFile(
    path.join(options.vaultDir, readmeTargetPath(fixtures)),
  );
  if (source === null) {
    problems.push("tests/manual/README.md is missing");
  } else if (target !== source) {
    problems.push("manual/README.md does not match tests/manual/README.md");
  }
  return source ?? "";
}

async function checkCard(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  scenario: ManualScenario,
  fileName: "reference.md" | "scenario.md",
  problems: string[],
): Promise<void> {
  const source = cardSourcePath(options.testsManualDir, scenario.id, fileName);
  const content = await textFile(source);
  if (content === null) {
    if (fileName === "scenario.md" && scenario.notes.length > 0) {
      problems.push(
        `scenario ${scenario.id} has notes but no scenario.md card`,
      );
    }
    return;
  }
  const targetRelative = cardTargetPath(fixtures, scenario, fileName);
  const target = await textFile(path.join(options.vaultDir, targetRelative));
  if (target !== content) {
    problems.push(`card ${targetRelative} does not match its source`);
  }
  if (/```note-form/.test(content)) {
    problems.push(`card ${targetRelative} must not contain a note-form fence`);
  }
}

async function checkReadmeLinks(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  readme: string,
  problems: string[],
): Promise<Set<string>> {
  const root = fixtures.rootFolder;
  const rootPath = path.join(options.vaultDir, root);
  const linked = new Set<string>();
  for (const link of localLinks(readme)) {
    const resolved = path.resolve(rootPath, decodeLink(link));
    const relative = path.relative(rootPath, resolved);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      problems.push(`README link ${link} leaves the manual folder`);
      continue;
    }
    linked.add(resolved);
    if ((await textFile(resolved)) === null) {
      problems.push(`README link ${link} does not resolve`);
    }
  }
  return linked;
}

async function checkScenarioCardLinks(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  linked: ReadonlySet<string>,
  problems: string[],
): Promise<void> {
  for (const scenario of fixtures.scenarios) {
    const source = await textFile(
      cardSourcePath(options.testsManualDir, scenario.id, "scenario.md"),
    );
    if (source === null) {
      continue;
    }
    const target = path.resolve(
      options.vaultDir,
      cardTargetPath(fixtures, scenario, "scenario.md"),
    );
    if (!linked.has(target)) {
      problems.push(
        `README does not link the scenario card for ${scenario.id}`,
      );
    }
  }
}

async function checkCards(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  problems: string[],
): Promise<void> {
  const readme = await checkReadme(options, fixtures, problems);
  for (const scenario of fixtures.scenarios) {
    for (const fileName of ["scenario.md", "reference.md"] as const) {
      await checkCard(options, fixtures, scenario, fileName, problems);
    }
  }
  const linked = await checkReadmeLinks(options, fixtures, readme, problems);
  await checkScenarioCardLinks(options, fixtures, linked, problems);
}

async function checkStateHeader(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  state: ManualState,
  notes: ReadonlyMap<string, { note: ManualNote; scenario: ManualScenario }>,
  stateByKey: ReadonlyMap<string, ManualStateNote>,
  problems: string[],
): Promise<void> {
  if (state.vault !== path.resolve(options.vaultDir)) {
    problems.push("manual-state.json belongs to another vault");
  }
  if (
    state.settings.rootFolder !== fixtures.rootFolder ||
    state.settings.ankiDeck !== fixtures.defaultDeck
  ) {
    problems.push("manual-state.json settings do not match the fixtures");
  }
  if (!isSameSet(state.decks, manualDecks(fixtures))) {
    problems.push("manual-state.json decks do not match the fixtures");
  }
  if (!isSameSet(state.folders, managedFolders(fixtures))) {
    problems.push("manual-state.json folders do not match the fixtures");
  }
  for (const folder of managedFolders(fixtures)) {
    if (!(await isFolder(path.join(options.vaultDir, folder)))) {
      problems.push(`the manual folder ${folder} is missing`);
    }
  }
  if (!isSameSet([...stateByKey.keys()], [...notes.keys()])) {
    problems.push("manual-state.json notes do not match the fixtures");
  }
}

async function checkState(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  state: ManualState,
  problems: string[],
): Promise<void> {
  const notes = noteIndex(fixtures);
  const stateByKey = new Map(state.notes.map((note) => [note.key, note]));
  await checkStateHeader(options, fixtures, state, notes, stateByKey, problems);
  const media = mediaByName(fixtures);
  for (const [key, entry] of notes) {
    const stateNote = stateByKey.get(key);
    if (stateNote === undefined) {
      continue;
    }
    await checkVaultNote(
      options,
      fixtures,
      stateNote,
      entry.note,
      scenarioTarget(entry.scenario, entry.note),
      media,
      problems,
    );
  }
}

async function checkSettings(
  options: ManualCheckOptions,
  fixtures: ManualFixtures,
  problems: string[],
): Promise<void> {
  let stored: StoredSettings;
  try {
    stored = await readSettings(settingsFile(options.vaultDir));
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
    return;
  }
  if (
    stored["rootFolder"] !== fixtures.rootFolder ||
    stored["ankiDeck"] !== fixtures.defaultDeck
  ) {
    problems.push("data.json scope settings do not match the fixtures");
  }
}

export async function checkManual(
  options: ManualCheckOptions,
): Promise<ManualCheckReport> {
  const fixtures = loadFixtures(options.testsManualDir);
  const problems: string[] = [];
  await checkSettings(options, fixtures, problems);
  checkTwins(fixtures, mediaByName(fixtures), problems);
  await checkCards(options, fixtures, problems);
  const state = await readState(options.vaultDir);
  if (state === null) {
    problems.push("no manual seed found; run pnpm run manual:seed");
  } else {
    await checkState(options, fixtures, state, problems);
  }
  return {
    decks: manualDecks(fixtures).length,
    notes: fixtures.scenarios.reduce(
      (total, scenario) => total + scenario.notes.length,
      0,
    ),
    problems,
    scenarios: fixtures.scenarios.length,
  };
}
