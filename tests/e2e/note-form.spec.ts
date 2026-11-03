/**
 * Runs the note form inside a real Obsidian: one vault, one note-form block,
 * opened from the file explorer in reading mode. Screenshots stop above the
 * status bar, where Obsidian's word count and `startAnkiStatusPolling` write on
 * their own schedule.
 */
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
