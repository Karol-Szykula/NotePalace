/**
 * The editor leaves the reading tab where the user scrolled it; typing does
 * not pull it back to the field. A save remount still reveals the caret.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

const longBack = Array.from({ length: 30 }, (_, index) => `line ${index}`).join(
  "\n",
);

test("given a long field when the user scrolls up and types then the tab stays put", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back with a long value", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(longBack);
  });
  const editor = app.noteForm.field("Back");
  await step("scroll up over the field", () => app.wheelOver(editor, -400));
  const before = await app.readingScroll();

  // when
  await step("type at the end", async () => {
    await editor.press("End");
    await editor.type("x");
  });

  // then
  await step("the tab stays where the user left it", async () => {
    const after = await app.readingScroll();
    expect(after.scrollTop).toBeLessThanOrEqual(before.scrollTop + 1);
    await expect(editor).toHaveValue(`${longBack}x`);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a long field when the autosave remounts the form then the caret stays in view", async ({
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back with a long value", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(longBack);
  });

  // when
  await step("wait for the save", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain("line 29");
  });

  // then
  await step("the caret stays in the tab", async () => {
    await expect
      .poll(
        async () => {
          const view = await app.readingView.boundingBox();
          const field = await app.noteForm.field("Back").boundingBox();
          const scroll = await app.readingScroll();
          if (view === null || field === null) {
            return false;
          }
          return (
            scroll.scrollTop > 0 &&
            field.y + field.height <= view.y + view.height
          );
        },
        { timeout: 5_000 },
      )
      .toBe(true);
  });
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});
