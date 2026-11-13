/**
 * Pins the dialog alone in a browser: the data a reader sees on the review
 * screen, and the takeover when `Map fields` is pressed.
 */
import { expect, test } from "@playwright/test";
import { syncDialog } from "./model/notepalace/SyncDialog.po";

test("given the dialog when mounted then the review shows its counts and the conflict", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/Flow";

  // when
  const root = await mount(storyId);
  const dialog = syncDialog(root);

  // then
  await expect(dialog.title()).toHaveText("Sync with Anki");
  await expect(dialog.text("2 conflicts")).toBeVisible();
  await expect(dialog.section("Conflicts")).toBeVisible();
  await expect(dialog.note("The capital of France")).toBeVisible();
});

test("given the review when Map fields is pressed then the mapping screen lists the models", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/Flow";
  const root = await mount(storyId);
  const dialog = syncDialog(root);

  // when
  await dialog.mapFields().click();

  // then
  await expect(dialog.title()).toHaveText("Map fields");
  await expect(dialog.model("Vocabulary notes")).toBeVisible();
  await expect(dialog.cancel()).toBeVisible();
  await expect(dialog.save()).toBeVisible();
  await expect(dialog.close()).not.toBeVisible();
});
