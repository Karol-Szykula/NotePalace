import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "src/conf/guards";
import type { NoteLifecycleRecord } from "src/services/notes/lifecycle-records";
import type { AnkiConnect } from "../../helpers/anki-connect-client";
import {
  cardSourcePath,
  cardTargetPath,
  deckUnderTest,
  existingScenarioCards,
  fixtureMediaPattern,
  isManualDeckName,
  manualDecks,
  mediaByName,
  mediaNameForReference,
  mediaSourcePath,
  readmeSourcePath,
  readmeTargetPath,
  scenarioTarget,
  targetFolderPath,
  targetMediaFolder,
  vaultContentFor,
  type ManualFixtures,
  type ManualNote,
  type ManualNoteContent,
  type ManualScenario,
  type ManualTarget,
} from "./fixtures";
import { noteFileName, parseNoteForms } from "./note-form";
import { isFile, readSettings, readTextOrNull, settingsFile } from "./storage";

export interface PreparedVault {
  fixtures: ManualFixtures;
  ids: ReadonlyMap<string, number>;
  records: Readonly<Record<number, NoteLifecycleRecord>>;
  testsManualDir: string;
  vaultDir: string;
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

function checkTwins(fixtures: ManualFixtures, problems: string[]): void {
  const entries = mediaByName(fixtures);
  const notes = noteIndex(fixtures);
  for (const scenario of fixtures.scenarios) {
    for (const note of scenario.notes) {
      for (const twinKey of note.twins ?? []) {
        const twin = notes.get(twinKey);
        if (twin === undefined) {
          problems.push(
            `note ${note.key} points at the missing twin ${twinKey}`,
          );
          continue;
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

async function checkCard(
  prepared: PreparedVault,
  scenario: ManualScenario,
  problems: string[],
): Promise<void> {
  const source = cardSourcePath(prepared.testsManualDir, scenario.id);
  if (!(await isFile(source))) {
    if (scenario.notes.length > 0) {
      problems.push(`scenario ${scenario.id} has notes but no card`);
    }
    return;
  }
  const targetRelative = cardTargetPath(prepared.fixtures, scenario);
  const target = path.join(prepared.vaultDir, targetRelative);
  const targetContent = await readTextOrNull(target);
  if (targetContent !== (await readTextOrNull(source))) {
    problems.push(`card ${targetRelative} does not match its source`);
  }
  if (targetContent !== null && /```note-form/.test(targetContent)) {
    problems.push(`card ${targetRelative} must not contain a note-form fence`);
  }
}

async function checkCards(
  prepared: PreparedVault,
  problems: string[],
): Promise<void> {
  const source = await readTextOrNull(
    readmeSourcePath(prepared.testsManualDir),
  );
  if (source === null) {
    problems.push("tests/manual/README.md is missing");
  } else {
    const readmeTarget = path.join(
      prepared.vaultDir,
      readmeTargetPath(prepared.fixtures),
    );
    if ((await readTextOrNull(readmeTarget)) !== source) {
      problems.push("manual/README.md does not match tests/manual/README.md");
    }
  }
  for (const scenario of prepared.fixtures.scenarios) {
    await checkCard(prepared, scenario, problems);
  }
}

async function checkMedia(
  prepared: PreparedVault,
  note: ManualNote,
  target: ManualTarget,
  problems: string[],
): Promise<void> {
  for (const name of note.media ?? []) {
    const source = prepared.fixtures.media.find((entry) => entry.name === name);
    if (source === undefined) {
      problems.push(`media ${name} for ${note.key} is not declared`);
      continue;
    }
    const written = await readFile(
      path.join(
        prepared.vaultDir,
        targetMediaFolder(prepared.fixtures, target),
        name,
      ),
    ).catch(() => null);
    const expected = await readFile(
      mediaSourcePath(prepared.testsManualDir, source),
    ).catch(() => null);
    if (written === null || expected === null || !written.equals(expected)) {
      problems.push(`media ${name} for ${note.key} is missing or differs`);
    }
  }
}

async function checkVaultNote(
  prepared: PreparedVault,
  note: ManualNote,
  target: ManualTarget,
  problems: string[],
): Promise<void> {
  const content = vaultContentFor(note);
  if (content === null) {
    return;
  }
  const id = prepared.ids.get(note.key);
  if (id === undefined) {
    problems.push(`note ${note.key} has no id`);
    return;
  }
  const expectedPath = `${targetFolderPath(prepared.fixtures, target)}/${noteFileName(content.front, id)}`;
  const source = await readTextOrNull(
    path.join(prepared.vaultDir, expectedPath),
  );
  if (source === null) {
    problems.push(`note ${note.key} is missing at ${expectedPath}`);
    return;
  }
  let forms;
  try {
    forms = parseNoteForms(source);
  } catch (error) {
    problems.push(
      `note ${note.key} does not parse: ${error instanceof Error ? error.message : String(error)}`,
    );
    return;
  }
  if (forms.length !== 1) {
    problems.push(`note ${note.key} has ${String(forms.length)} note forms`);
    return;
  }
  const form = forms[0];
  if (
    form?.id !== id ||
    form?.front !== content.front ||
    form?.back !== content.back ||
    form?.tags !== content.tags ||
    form?.model !== note.model
  ) {
    problems.push(`note ${note.key} does not match the fixture`);
  }
  await checkMedia(prepared, note, target, problems);
}

async function checkVault(
  prepared: PreparedVault,
  problems: string[],
): Promise<void> {
  for (const scenario of prepared.fixtures.scenarios) {
    for (const note of scenario.notes) {
      await checkVaultNote(
        prepared,
        note,
        scenarioTarget(scenario, note),
        problems,
      );
    }
  }
}

async function checkSettings(
  prepared: PreparedVault,
  problems: string[],
): Promise<void> {
  const stored = await readSettings(settingsFile(prepared.vaultDir));
  const scope = {
    ankiDeck: deckUnderTest(prepared.fixtures),
    rootFolder: prepared.fixtures.rootFolder,
  };
  if (
    stored["rootFolder"] !== scope.rootFolder ||
    stored["ankiDeck"] !== scope.ankiDeck
  ) {
    problems.push("data.json scope settings do not match the fixtures");
  }
  const ledger = stored["noteLifecycle"];
  if (!isRecord(ledger)) {
    problems.push("data.json noteLifecycle must be an object");
  } else {
    const expectedIds = Object.keys(prepared.records);
    const storedIds = Object.keys(ledger);
    if (
      expectedIds.length !== storedIds.length ||
      expectedIds.some((id) => !storedIds.includes(id))
    ) {
      problems.push("data.json noteLifecycle does not match the fixtures");
    }
    for (const [id, record] of Object.entries(prepared.records)) {
      const storedRecord = ledger[id];
      if (
        !isRecord(storedRecord) ||
        storedRecord["lastDeck"] !== record.lastDeck ||
        storedRecord["lastHash"] !== record.lastHash ||
        storedRecord["lastMediaHash"] !== record.lastMediaHash ||
        storedRecord["lastMod"] !== record.lastMod
      ) {
        problems.push(`data.json record ${id} does not match the fixtures`);
      }
    }
  }
  const mappings = stored["fieldMappings"];
  if (isRecord(mappings) && Object.keys(mappings).length > 0) {
    problems.push("data.json fieldMappings must stay empty after preparation");
  }
  if (
    await isFile(
      path.join(
        prepared.vaultDir,
        ".obsidian",
        "plugins",
        "notepalace",
        "manual-state.json",
      ),
    )
  ) {
    problems.push("manual-state.json must not exist after preparation");
  }
}

async function checkTopLevel(
  prepared: PreparedVault,
  problems: string[],
): Promise<void> {
  const outsideRoots = prepared.fixtures.scenarios.flatMap((scenario) =>
    scenario.outside?.root === undefined ? [] : [scenario.outside.root],
  );
  const allowed = new Set([
    ".git",
    ".gitignore",
    ".obsidian",
    prepared.fixtures.rootFolder,
    ...outsideRoots,
  ]);
  for (const entry of await readdir(prepared.vaultDir)) {
    if (!allowed.has(entry)) {
      problems.push(`unexpected entry ${entry} remains in the test vault`);
    }
  }
}

export async function verifyPrepared(
  prepared: PreparedVault,
): Promise<string[]> {
  const problems: string[] = [];
  checkTwins(prepared.fixtures, problems);
  await checkCards(prepared, problems);
  await checkVault(prepared, problems);
  await checkSettings(prepared, problems);
  await checkTopLevel(prepared, problems);
  return problems;
}

export interface IsolationCheck {
  anki: Pick<AnkiConnect, "deckNames" | "mediaFileNames">;
  fixtures: ManualFixtures;
  ids: ReadonlyMap<string, number>;
  testsManualDir: string;
  vaultDir: string;
}

function isolationRoots(fixtures: ManualFixtures): string[] {
  const roots = new Set<string>([fixtures.rootFolder]);
  for (const scenario of fixtures.scenarios) {
    const root = scenario.outside?.root;
    if (root !== undefined) {
      roots.add(root);
    }
  }
  return [...roots];
}

function relativePath(base: string, target: string): string {
  return path.relative(base, target).split(path.sep).join("/");
}

async function isFolder(target: string): Promise<boolean> {
  try {
    return (await stat(target)).isDirectory();
  } catch {
    return false;
  }
}

async function vaultPaths(
  vaultDir: string,
  roots: readonly string[],
): Promise<string[]> {
  const paths: string[] = [];
  for (const root of roots) {
    const folder = path.join(vaultDir, root);
    if (!(await isFolder(folder))) {
      continue;
    }
    const entries = await readdir(folder, {
      recursive: true,
      withFileTypes: true,
    });
    for (const entry of entries) {
      paths.push(
        relativePath(vaultDir, path.join(entry.parentPath, entry.name)),
      );
    }
  }
  return paths;
}

function notePath(
  fixtures: ManualFixtures,
  note: ManualNote,
  target: ManualTarget,
  id: number,
): string | null {
  const content = vaultContentFor(note);
  if (content === null) {
    return null;
  }
  return `${targetFolderPath(fixtures, target)}/${noteFileName(content.front, id)}`;
}

async function expectedVaultPaths(check: IsolationCheck): Promise<Set<string>> {
  const expected = new Set<string>();
  const addFolder = (relative: string): void => {
    let folder = relative;
    while (folder !== "." && folder !== "") {
      expected.add(folder);
      folder = path.posix.dirname(folder);
    }
  };
  const addFile = (relative: string): void => {
    expected.add(relative);
    addFolder(path.posix.dirname(relative));
  };
  addFile(readmeTargetPath(check.fixtures));
  for (const card of existingScenarioCards(
    check.testsManualDir,
    check.fixtures,
  )) {
    addFile(card);
  }
  for (const scenario of check.fixtures.scenarios) {
    for (const note of scenario.notes) {
      const id = check.ids.get(note.key);
      if (id === undefined) {
        continue;
      }
      const target = scenarioTarget(scenario, note);
      const relative = notePath(check.fixtures, note, target, id);
      if (relative !== null) {
        addFile(relative);
      }
      for (const name of note.media ?? []) {
        addFile(`${targetMediaFolder(check.fixtures, target)}/${name}`);
      }
    }
  }
  return expected;
}

async function checkVaultIsolation(
  check: IsolationCheck,
  problems: string[],
): Promise<void> {
  const expected = await expectedVaultPaths(check);
  const roots = isolationRoots(check.fixtures);
  for (const entry of await vaultPaths(check.vaultDir, roots)) {
    if (!expected.has(entry)) {
      problems.push(`unexpected ${entry} remains in the test vault`);
    }
  }
}

async function checkDeckIsolation(
  check: IsolationCheck,
  problems: string[],
): Promise<void> {
  const actual = (await check.anki.deckNames()).filter(isManualDeckName).sort();
  const expected = [...manualDecks(check.fixtures)].sort();
  for (const deck of actual) {
    if (!expected.includes(deck)) {
      problems.push(`unexpected Anki deck ${deck} remains`);
    }
  }
  for (const deck of expected) {
    if (!actual.includes(deck)) {
      problems.push(`Anki deck ${deck} is missing`);
    }
  }
}

async function checkMediaIsolation(
  check: IsolationCheck,
  problems: string[],
): Promise<void> {
  const actual = (await check.anki.mediaFileNames(fixtureMediaPattern)).sort();
  const expected = check.fixtures.media.map((entry) => entry.name).sort();
  for (const name of actual) {
    if (!expected.includes(name)) {
      problems.push(`unexpected Anki media ${name} remains`);
    }
  }
  for (const name of expected) {
    if (!actual.includes(name)) {
      problems.push(`Anki media ${name} is missing`);
    }
  }
}

export async function verifyIsolation(
  check: IsolationCheck,
): Promise<string[]> {
  const problems: string[] = [];
  await checkVaultIsolation(check, problems);
  await checkDeckIsolation(check, problems);
  await checkMediaIsolation(check, problems);
  return problems;
}
