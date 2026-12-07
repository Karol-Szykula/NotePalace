/**
 * Pins the dialog alone in a browser: the data a reader sees on the review
 * screen, and the takeover when `Map fields` is pressed.
 */
import { expect, test } from "@playwright/test";
import { longConflictTitle } from "../gallery/fixtures/sync-flow";
import { syncDialog } from "./model/notepalace/SyncDialog.po";

test("given the real plan when mounted then the review shows its counts and the conflict", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/RealPlan";

  // when
  const root = await mount(storyId);
  const dialog = syncDialog(root);

  // then
  await expect(dialog.title()).toHaveText("Sync with Anki");
  await expect(dialog.text("1 conflict")).toBeVisible();
  await expect(dialog.section("Conflicts")).toBeVisible();
  await expect(dialog.note(longConflictTitle)).toBeVisible();
});

test("given a long conflict front when the flow is mounted then the row ellipsizes it and keeps the full text in the tooltip", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/Flow";
  const root = await mount(storyId);
  const title = root
    .locator(".notepalace-sync-dialog__row-title")
    .filter({ hasText: longConflictTitle });

  // when
  const sizes = await title.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));

  // then
  await expect(title).toHaveCSS("text-overflow", "ellipsis");
  await expect(title).toHaveCSS("white-space", "nowrap");
  await expect(title).toHaveAttribute("title", longConflictTitle);
  expect(sizes.scrollWidth).toBeGreaterThan(sizes.clientWidth);
});

test("given the review footer when mounted then Close and Apply share a width", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/Flow";
  const root = await mount(storyId);
  const dialog = syncDialog(root);
  const close = dialog.close();
  const apply = dialog.apply();

  // when
  const closeBox = await close.boundingBox();
  const applyBox = await apply.boundingBox();

  // then
  expect(closeBox).not.toBeNull();
  expect(applyBox).not.toBeNull();
  expect(closeBox?.width).toBe(applyBox?.width);
  expect(closeBox?.width).toBeGreaterThan(0);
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
  await expect(dialog.model("Exotic")).toBeVisible();
  await expect(dialog.cancel()).toBeVisible();
  await expect(dialog.save()).toBeVisible();
  await expect(dialog.close()).not.toBeVisible();
});

for (const key of ["Enter", "Space"]) {
  test(`given the review when Map fields is pressed with ${key} then the mapping screen lists the models`, async ({
    mount,
  }) => {
    // given
    const storyId = "sync-dialog/SyncDialog/Flow";
    const root = await mount(storyId);
    const dialog = syncDialog(root);

    // when
    await dialog.mapFields().press(key);

    // then
    await expect(dialog.title()).toHaveText("Map fields");
    await expect(dialog.model("Exotic")).toBeVisible();
  });
}
