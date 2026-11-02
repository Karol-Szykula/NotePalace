/**
 * Runs the note form inside a real Obsidian: one vault, one note-form block,
 * opened from the file explorer in reading mode. Screenshots stop above the
 * status bar, where Obsidian's word count and `startAnkiStatusPolling` write on
 * their own schedule.
 */
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { formNoteTitle } from "./vault";

test("given a vault with a note-form block when the user opens the note then the form is rendered", async ({
  obsidian,
}) => {
  const { page, step } = obsidian;

  await step("click the note in the file explorer", () =>
    page.locator(".nav-file-title", { hasText: formNoteTitle }).click(),
  );
  await step("the note opens in reading mode", async () => {
    await expect(
      page.locator(".workspace-tab-header.mod-active"),
    ).toContainText(formNoteTitle);
    await expect(page.locator(".markdown-preview-view")).toBeVisible();
  });
  await step("the form shows the note fields", async () => {
    const form = page.locator(".note-form").filter({ visible: true });
    await expect(form.getByText("What is 2 + 2?")).toBeVisible();
    await expect(form.getByText("math")).toBeVisible();
  });
});
