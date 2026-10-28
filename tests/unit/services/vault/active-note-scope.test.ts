/**
 * @jest-environment jsdom
 *
 * The active note's scope: the deck its file folder implies, the note-form
 * block's id and front, and what a sync-note command gets when nothing is open.
 */
import "obsidian-test-mocks/jest-setup";
import type { App } from "obsidian";
import { App as ObsidianApp, TFile } from "obsidian-test-mocks/obsidian";
import { activeNoteScope } from "src/services/vault/active-note-scope";

function noteBlock(front: string, id?: number): string {
  const lines = ["```note-form", `front: ${front}`, "back: B", "model: Basic"];
  if (id !== undefined) {
    lines.push(`id: ${id}`);
  }
  lines.push("```");
  return lines.join("\n");
}

async function activateFile(app: App, path: string): Promise<void> {
  const file = app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`missing file ${path}`);
  }
  const leaf = app.workspace.getLeaf();
  await leaf.openFile(file);
  app.workspace.setActiveLeaf(leaf);
}

async function scopeActiveFile(app: ObsidianApp): Promise<unknown> {
  return await activeNoteScope(app as unknown as App);
}

test("given an active note with a block when scoped then its folder, id and front describe it", async () => {
  // given
  const app = ObsidianApp.createConfigured__({
    files: { "Languages/Note.md": `${noteBlock("Fresh note", 42)}\n` },
  });
  await activateFile(app as unknown as App, "Languages/Note.md");

  // when
  const scope = await scopeActiveFile(app);

  // then
  expect(scope).toEqual({
    deckName: "Languages",
    filePath: "Languages/Note.md",
    noteId: 42,
    query: "Fresh note",
  });
});

test("given an active note without a block when scoped then there is no scope", async () => {
  // given
  const app = ObsidianApp.createConfigured__({
    files: { "Languages/Empty.md": "Just prose, no note-form block.\n" },
  });
  await activateFile(app as unknown as App, "Languages/Empty.md");

  // when
  const scope = await scopeActiveFile(app);

  // then
  expect(scope).toBeNull();
});

test("given no active file when scoped then there is no scope", async () => {
  // given
  const app = ObsidianApp.createConfigured__({ files: {} });

  // when
  const scope = await scopeActiveFile(app);

  // then
  expect(scope).toBeNull();
});

test("given an active note in an ignored directory when scoped then there is no scope", async () => {
  // given
  const app = ObsidianApp.createConfigured__({
    files: { "Templates/Note.md": `${noteBlock("Template note", 7)}\n` },
  });
  await activateFile(app as unknown as App, "Templates/Note.md");
  const ignoredDirectories = "Templates";

  // when
  const scope = await activeNoteScope(
    app as unknown as App,
    ignoredDirectories,
  );

  // then
  expect(scope).toBeNull();
});

test("given an ignored directory when the import side scopes without it then the note still scopes", async () => {
  // given
  const app = ObsidianApp.createConfigured__({
    files: { "Templates/Note.md": `${noteBlock("Template note", 7)}\n` },
  });
  await activateFile(app as unknown as App, "Templates/Note.md");

  // when
  const scope = await activeNoteScope(app as unknown as App);

  // then
  expect(scope).toEqual({
    deckName: "Templates",
    filePath: "Templates/Note.md",
    noteId: 7,
    query: "Template note",
  });
});
