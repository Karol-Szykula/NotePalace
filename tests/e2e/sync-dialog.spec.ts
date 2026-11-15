/**
 * The sync dialog: one window, opened by the command and by the ribbon icon.
 * For now it carries its header and nothing else.
 *
 * Obsidian 1.14 renders a modal in its own window, so the assertions run
 * against the page that holds the dialog, not the vault window.
 */
import { expect, test } from "./fixtures";

const dialogTitle = "Sync with Anki";
const syncCommandId = "notepalace:sync-with-anki";

test("given the plugin loaded when the user runs the sync command then the dialog runs the real plan and reports the failure", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;

  // when
  await step("run the sync command", () => app.runCommand(syncCommandId));

  // then
  await step("the dialog is open", async () => {
    await expect(await app.syncDialog.root()).toBeVisible();
    await expect(await app.syncDialog.title()).toHaveText(dialogTitle);
    await expect(await app.syncDialog.failed()).toBeVisible();
    await expect(await app.syncDialog.retry()).toBeVisible();
  });
});

test("given the plugin loaded when the user clicks the sync ribbon icon then the same dialog runs the real plan and reports the failure", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;

  // when
  await step("click the ribbon icon", () => app.clickRibbon(dialogTitle));

  // then
  await step("the dialog is open", async () => {
    await expect(await app.syncDialog.root()).toBeVisible();
    await expect(await app.syncDialog.title()).toHaveText(dialogTitle);
    await expect(await app.syncDialog.failed()).toBeVisible();
    await expect(await app.syncDialog.retry()).toBeVisible();
  });
});

test("given the dialog is open when the user clicks Close then the window is gone", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await step("open the dialog", () => app.runCommand(syncCommandId));
  const dialog = await app.syncDialog.root();
  await expect(dialog).toBeVisible();

  // when
  await step("close it", () => app.syncDialog.close());

  // then
  await expect(dialog).toHaveCount(0);
});

test("given the dialog is open when the user presses Escape then the window is gone", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await step("open the dialog", () => app.runCommand(syncCommandId));
  const dialog = await app.syncDialog.root();
  await expect(dialog).toBeVisible();

  // when
  await step("press Escape", () => dialog.press("Escape"));

  // then
  await expect(dialog).toHaveCount(0);
});
