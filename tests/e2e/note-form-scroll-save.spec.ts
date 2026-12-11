/**
 * The tab keeps the user's place across a save remount and resumes following
 * the caret once the field is back in view.
 */
import type { ElementHandle } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type ObsidianSession } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

const longBack = Array.from({ length: 30 }, (_, index) => `line ${index}`).join(
  "\n",
);
const visibleAboveBottom = 24;

async function openLongBack(obsidian: ObsidianSession): Promise<void> {
  const { app, step } = obsidian;
  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back with a long value", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(longBack);
  });
}

async function waitForText(notePath: string, text: string): Promise<void> {
  await expect
    .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
    .toContain(text);
}

async function waitForScroll(obsidian: ObsidianSession): Promise<void> {
  await expect
    .poll(async () => (await obsidian.app.readingScroll()).scrollTop, {
      timeout: 5_000,
    })
    .toBeGreaterThan(0);
}

async function placeholderHandle(
  obsidian: ObsidianSession,
): Promise<ElementHandle> {
  const handle = await obsidian.app.noteForm.preview.elementHandle();
  if (handle === null) {
    throw new Error("the note-form placeholder is missing");
  }
  return handle;
}

async function waitForRemount(placeholder: ElementHandle): Promise<void> {
  await expect
    .poll(() => placeholder.evaluate((element) => element.isConnected))
    .toBe(false);
}

async function placeBackBottom(
  obsidian: ObsidianSession,
  offset: number,
): Promise<void> {
  const { app } = obsidian;
  await app.readingView.evaluate((view, bottomOffset) => {
    const field = document.querySelector(".note-form__input--multiline");
    if (field === null) {
      return;
    }
    const fieldRect = field.getBoundingClientRect();
    const viewRect = view.getBoundingClientRect();
    const absoluteBottom = fieldRect.bottom + view.scrollTop;
    view.scrollTop = Math.max(
      0,
      absoluteBottom - viewRect.bottom - bottomOffset,
    );
  }, offset);
  await expect
    .poll(
      async () => {
        const view = await app.readingView.boundingBox();
        const field = await app.noteForm.field("Back").boundingBox();
        if (view === null || field === null) {
          return false;
        }
        const bottom = field.y + field.height;
        return Math.abs(bottom - (view.y + view.height + offset)) <= 8;
      },
      { timeout: 5_000 },
    )
    .toBe(true);
}

test("given a long field when the user scrolls away and the autosave remounts then the tab keeps its place", async ({
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  await openLongBack(obsidian);
  await step("wait for the first save", () => waitForText(notePath, "line 29"));
  await step("wait for the caret reveal", () => waitForScroll(obsidian));
  const placeholder = await placeholderHandle(obsidian);
  const editor = app.noteForm.field("Back");
  await step("scroll up over the field", () => app.wheelOver(editor, -400));
  await step("place the field bottom below the view", () =>
    placeBackBottom(obsidian, 40),
  );
  const before = await app.readingScroll();

  // when
  await step("type at the end", async () => {
    await editor.press("End");
    await editor.type("x");
  });
  await step("wait for the second save", () =>
    waitForText(notePath, "line 29x"),
  );
  await step("wait for the remount", () => waitForRemount(placeholder));

  // then
  await step("the tab keeps the user's place", async () => {
    await waitForScroll(obsidian);
    const after = await app.readingScroll();
    expect(before.scrollTop).toBeGreaterThan(0);
    expect(Math.abs(after.scrollTop - before.scrollTop)).toBeLessThanOrEqual(2);
    await expect(editor).toHaveValue(`${longBack}x`);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a long field when the user returns to it and types then the caret follows again", async ({
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  await openLongBack(obsidian);
  await step("wait for the first save", () => waitForText(notePath, "line 29"));
  await step("wait for the caret reveal", () => waitForScroll(obsidian));
  const placeholder = await placeholderHandle(obsidian);
  const editor = app.noteForm.field("Back");
  await step("scroll up over the field", () => app.wheelOver(editor, -400));
  await step("type away from the field", async () => {
    await editor.press("End");
    await editor.type("x");
  });
  await step("wait for the second save", () =>
    waitForText(notePath, "line 29x"),
  );
  await step("wait for the remount", () => waitForRemount(placeholder));

  // when
  const returned = await step("scroll back to the field", async () => {
    await placeBackBottom(obsidian, -visibleAboveBottom);
    return await app.readingScroll();
  });
  const longerBack = `${longBack}x\nline 30\nline 31\nline 32\nline 33\nline 34`;
  await step("type more lines at the field", () => editor.fill(longerBack));

  // then
  await step("the caret stays in the tab", async () => {
    await expect
      .poll(
        async () => {
          const view = await app.readingView.boundingBox();
          const field = await editor.boundingBox();
          if (view === null || field === null) {
            return false;
          }
          return field.y + field.height <= view.y + view.height;
        },
        { timeout: 5_000 },
      )
      .toBe(true);
    const after = await app.readingScroll();
    expect(after.scrollTop).toBeGreaterThan(returned.scrollTop);
    await expect(editor).toHaveValue(longerBack);
  });
  await step("close the editor", () => editor.press("Escape"));
});
