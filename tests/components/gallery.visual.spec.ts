/**
 * Pins how every gallery story looks. Each entry is one screen: adding a story
 * to the gallery means adding it here and refreshing the images.
 */
import { expect, test, type Page } from "@playwright/test";

const subPixelScrollTolerance = 1;

const screens = [
  "note-form/BasicNoteForm/Read",
  "note-form/BasicNoteForm/ReadWithError",
  "note-form/BasicNoteForm/ReadWithImage",
  "note-form/BasicNoteForm/ReadWithList",
  "note-form/ClozeNoteForm/Read",
  "note-form/ClozeNoteForm/ReadWithError",
  "note-form/ClozeNoteForm/ReadWithImage",
  "sync-dialog/ConflictChoice",
  "sync-dialog/NoteRow",
  "sync-dialog/ReferenceRow",
  "sync-dialog/Section",
  "sync-dialog/SectionAction",
  "sync-dialog/Summary",
  "sync-dialog/SyncDialog/Applying",
  "sync-dialog/SyncDialog/Empty",
  "sync-dialog/SyncDialog/Export",
  "sync-dialog/SyncDialog/Flow",
  "sync-dialog/SyncDialog/Mapping",
  "sync-dialog/SyncDialog/RealCollection",
  "sync-dialog/SyncDialog/RealDone",
  "sync-dialog/SyncDialog/RealFailed",
  "sync-dialog/SyncDialog/RealMappings",
  "sync-dialog/SyncDialog/RealPlan",
  "sync-dialog/SyncDialog/RealStopped",
  "sync-dialog/SyncDialog/Scanning",
];

for (const screen of screens) {
  test(`given the ${screen} story when mounted then it looks the same`, async ({
    mount,
    page,
  }) => {
    // given
    const storyId = screen;

    // when
    await mount(storyId);

    // then
    const name = snapshotName(storyId);
    await expect(page).toHaveScreenshot(`${name}.png`);
    if (await scrollsDialogBody(page)) {
      await page.locator(".notepalace-sync-dialog__body").evaluate((body) => {
        body.scrollTop = body.scrollHeight;
      });
      await expect(page).toHaveScreenshot(`${name}-bottom.png`);
    }
  });
}

async function scrollsDialogBody(page: Page): Promise<boolean> {
  return await page.evaluate((tolerance) => {
    const body = document.querySelector(".notepalace-sync-dialog__body");
    return body !== null && body.scrollHeight > body.clientHeight + tolerance;
  }, subPixelScrollTolerance);
}

function snapshotName(storyId: string): string {
  return storyId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
