/**
 * The gallery seeds its Anki mock from the capture taken in #241, so these
 * stories pin the real models, field names and tags, not synthetic ones.
 */
import { expect, test } from "@playwright/test";
import { syncDialog } from "./model/notepalace/SyncDialog.po";

test("given the captured collection when the mapping opens then the real model fields are listed", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/RealMappings";

  // when
  const root = await mount(storyId);
  const dialog = syncDialog(root);

  // then
  await expect(dialog.model("Basic+tag-on-front")).toBeVisible();
  await expect(dialog.text("Przód")).toBeVisible();
  await expect(dialog.text("Tył")).toBeVisible();
});

test("given the captured collection when the review is mounted then the captured models need mapping", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/RealCollection";

  // when
  const root = await mount(storyId);
  const dialog = syncDialog(root);

  // then
  await expect(dialog.section("Needs mapping")).toBeVisible();
  await expect(dialog.model("Luka")).toBeVisible();
  await expect(dialog.model("normal-ccna")).toBeVisible();
});
