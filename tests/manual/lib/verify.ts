import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "src/conf/guards";
import {
  cardSourcePath,
  cardTargetPath,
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
  fileName: "reference.md" | "scenario.md",
  problems: string[],
): Promise<void> {
  const source = cardSourcePath(prepared.testsManualDir, scenario.id, fileName);
  if (!(await isFile(source))) {
    if (fileName === "scenario.md" && scenario.notes.length > 0) {
      problems.push(
        `scenario ${scenario.id} has notes but no scenario.md card`,
      );
    }
    return;
  }
  const targetRelative = cardTargetPath(prepared.fixtures, scenario, fileName);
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
  const readmeSource = readmeSourcePath(prepared.testsManualDir);
  const readmeTarget = path.join(
    prepared.vaultDir,
    readmeTargetPath(prepared.fixtures),
  );
  if (
    (await readTextOrNull(readmeTarget)) !==
    (await readTextOrNull(readmeSource))
  ) {
    problems.push("manual/README.md does not match tests/manual/README.md");
  }
  for (const scenario of prepared.fixtures.scenarios) {
    for (const fileName of ["scenario.md", "reference.md"] as const) {
      await checkCard(prepared, scenario, fileName, problems);
    }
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
    ankiDeck: prepared.fixtures.defaultDeck,
    rootFolder: prepared.fixtures.rootFolder,
  };
  if (
    stored["rootFolder"] !== scope.rootFolder ||
    stored["ankiDeck"] !== scope.ankiDeck
  ) {
    problems.push("data.json scope settings do not match the fixtures");
  }
  if (!isRecord(stored["noteLifecycle"])) {
    problems.push("data.json noteLifecycle must be an object");
  } else if (Object.keys(stored["noteLifecycle"]).length > 0) {
    problems.push("data.json noteLifecycle must stay empty after preparation");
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
