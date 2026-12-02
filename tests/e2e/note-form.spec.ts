/**
 * Runs the note form inside a real Obsidian: one vault, one note-form block,
 * opened from the file explorer in reading mode. Screenshots stop above the
 * status bar, where Obsidian's word count and `startAnkiStatusPolling` write on
 * their own schedule.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

test("given a vault with a note-form block when the user opens the note then the form is rendered", async ({
  obsidian,
}) => {
  const { app, step } = obsidian;

  await step("click the note in the file explorer", () =>
    app.openNote(formNoteTitle),
  );
  await step("the note opens in reading mode", async () => {
    await expect(app.activeTab).toContainText(formNoteTitle);
    await expect(app.readingView).toBeVisible();
  });
  await step("the form shows the note fields", async () => {
    await expect(app.noteForm.shows("What is 2 + 2?")).toBeVisible();
    await expect(app.noteForm.shows("math")).toBeVisible();
  });
});

test("given an edited back when saved then the block and the view hold it", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedBack = "6";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.edit().click();
    await app.noteForm.field("Back").fill(savedBack);
  });
  await step("save the form", async () => {
    await app.noteForm.done().click();
  });
  await step("the block holds the saved back", async () => {
    const source = await readFile(notePath, "utf8");
    expect(source).toMatch(/back:\s*"?6"?/u);
  });
  await step("the view shows the saved back", async () => {
    await expect(app.noteForm.shows(savedBack)).toBeVisible();
  });
});
