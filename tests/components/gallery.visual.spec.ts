/**
 * Pins how every gallery story looks. Each entry is one screen: adding a story
 * to the gallery means adding it here and refreshing the images.
 */
import { expect, test } from "@playwright/test";

const screens = [
  "note-form/BasicNoteForm/Read",
  "note-form/BasicNoteForm/ReadWithError",
  "note-form/BasicNoteForm/ReadWithImage",
  "note-form/BasicNoteForm/ReadWithList",
  "note-form/ClozeNoteForm/Read",
  "note-form/ClozeNoteForm/ReadWithError",
  "note-form/ClozeNoteForm/ReadWithImage",
  "sync-dialog/ConflictChoice",
  "sync-dialog/Footer",
  "sync-dialog/Header",
  "sync-dialog/NoteRow",
  "sync-dialog/ReferenceRow",
  "sync-dialog/Section",
  "sync-dialog/Summary",
  "sync-dialog/SyncDialog/Applying",
  "sync-dialog/SyncDialog/Done",
  "sync-dialog/SyncDialog/Empty",
  "sync-dialog/SyncDialog/Failed",
  "sync-dialog/SyncDialog/Flow",
  "sync-dialog/SyncDialog/Scanning",
  "sync-dialog/SyncDialog/Controls",
  "sync-dialog/SyncDialog/Mapping",
  "sync-dialog/SyncDialog/Rows",
  "sync-dialog/SyncDialog/Stopped",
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
    await expect(page).toHaveScreenshot(`${snapshotName(storyId)}.png`);
  });
}

function snapshotName(storyId: string): string {
  return storyId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
