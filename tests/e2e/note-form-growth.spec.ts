/**
 * The note-form editor grows with its content and leaves the scrollbar to the
 * reading tab, including the wheel and the caret while typing.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type ObsidianSession } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

const longBack = Array.from({ length: 30 }, (_, index) => `line ${index}`).join(
  "\n",
);

async function openBack(obsidian: ObsidianSession): Promise<void> {
  await obsidian.step("open the note", () =>
    obsidian.app.openNote(formNoteTitle),
  );
  await obsidian.step("start editing the back", () =>
    obsidian.app.noteForm.shows("4").click(),
  );
}

async function editBack(
  obsidian: ObsidianSession,
  value: string,
): Promise<void> {
  await openBack(obsidian);
  await obsidian.step("type the back", () =>
    obsidian.app.noteForm.field("Back").fill(value),
  );
}

test("given a short back when a long value is typed then the field and the tab grow", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await openBack(obsidian);
  const editor = app.noteForm.field("Back");
  const initial = await editor.boundingBox();
  const viewBefore = await app.readingScroll();

  // when
  await step("type a long value", () => editor.fill(longBack));

  // then
  await step("the field and the tab grow", async () => {
    const grown = await editor.boundingBox();
    const metrics = await editor.evaluate((field) => ({
      clientHeight: field.clientHeight,
      scrollHeight: field.scrollHeight,
    }));
    const viewAfter = await app.readingScroll();
    expect(initial).not.toBeNull();
    expect(grown).not.toBeNull();
    if (initial === null || grown === null) {
      throw new Error("the field is not laid out");
    }
    expect(grown.height).toBeGreaterThan(initial.height);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
    expect(viewAfter.scrollHeight).toBeGreaterThan(viewBefore.scrollHeight);
    expect(viewAfter.scrollHeight).toBeGreaterThan(viewAfter.clientHeight);
    await expect(editor).toHaveValue(longBack);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a grown form when the wheel is over the field then the tab scrolls", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await editBack(obsidian, longBack);
  const editor = app.noteForm.field("Back");
  await app.readingView.evaluate((view) => {
    view.scrollTop = 0;
  });
  const before = await app.readingScroll();

  // when
  await step("wheel over the field", () => app.wheelOver(editor, 300));

  // then
  await step("the tab scrolled", async () => {
    await expect
      .poll(async () => (await app.readingScroll()).scrollTop)
      .toBeGreaterThan(before.scrollTop);
    const metrics = await editor.evaluate((field) => ({
      clientHeight: field.clientHeight,
      scrollHeight: field.scrollHeight,
    }));
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a long field when it grows below the viewport then the caret stays in view", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await openBack(obsidian);
  const editor = app.noteForm.field("Back");

  // when
  await step("type a long value", () => editor.fill(longBack));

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
    const scroll = await app.readingScroll();
    expect(scroll.scrollTop).toBeGreaterThan(0);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a long draft when the field is switched away and back then the editor grows to it", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await editBack(obsidian, longBack);

  // when
  await step("switch to the front and back", async () => {
    await app.noteForm.readField("primary").click();
    await app.noteForm.readField("secondary").click();
  });

  // then
  await step(
    "the editor keeps the long draft without an inner scrollbar",
    async () => {
      const editor = app.noteForm.field("Back");
      await expect(editor).toHaveValue(longBack);
      const metrics = await editor.evaluate((field) => ({
        clientHeight: field.clientHeight,
        scrollHeight: field.scrollHeight,
      }));
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
    },
  );
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});

test("given a long back when the editor closes then the read field keeps the draft", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await editBack(obsidian, longBack);

  // when
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );

  // then
  await step("the read field keeps the draft", async () => {
    const back = app.noteForm.previewField("secondary");
    await expect(back).toContainText("line 29");
    const metrics = await back.evaluate((field) => ({
      clientHeight: field.clientHeight,
      scrollHeight: field.scrollHeight,
    }));
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
    await expect(app.noteForm.field("Back")).toHaveCount(0);
  });
});

test("given a back with blank lines when the editor closes then the read field counts every line", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const lineCount = 24;
  const blankBack = `x${"\n".repeat(lineCount - 1)}`;
  await editBack(obsidian, blankBack);

  // when
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );

  // then
  await step("the read field counts every line", async () => {
    const back = app.noteForm.previewField("secondary");
    const metrics = await back.evaluate((field) => {
      const value = field.querySelector(".note-form__read-value") ?? field;
      const style = getComputedStyle(value);
      return {
        clientHeight: value.clientHeight,
        height: field.getBoundingClientRect().height,
        lineHeight: Number.parseFloat(style.lineHeight),
        scrollHeight: value.scrollHeight,
      };
    });
    expect(metrics.height).toBeGreaterThanOrEqual(
      lineCount * metrics.lineHeight,
    );
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
  });
});

test("given a long saved back when it is reopened and shortened then the field and the tab shrink", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const shortBack = "line 0\nline 1";
  await editBack(obsidian, longBack);
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
  const back = app.noteForm.previewField("secondary");
  await expect(back).toContainText("line 29");
  await step("reopen the read field", () => back.click());
  const editor = app.noteForm.field("Back");
  const initial = await editor.boundingBox();
  const formBefore = await app.noteForm.editorForm.boundingBox();
  const viewBefore = await app.readingScroll();

  // when
  await step("shorten the value", () => editor.fill(shortBack));

  // then
  await step("the field and the tab shrink", async () => {
    const shrunk = await editor.boundingBox();
    const formAfter = await app.noteForm.editorForm.boundingBox();
    const viewAfter = await app.readingScroll();
    expect(initial).not.toBeNull();
    expect(shrunk).not.toBeNull();
    expect(formBefore).not.toBeNull();
    expect(formAfter).not.toBeNull();
    if (
      initial === null ||
      shrunk === null ||
      formBefore === null ||
      formAfter === null
    ) {
      throw new Error("the field or the form is not laid out");
    }
    expect(shrunk.height).toBeLessThan(initial.height);
    expect(formAfter.height).toBeLessThan(formBefore.height);
    expect(viewAfter.scrollHeight).toBeLessThan(viewBefore.scrollHeight);
    const metrics = await editor.evaluate((field) => ({
      clientHeight: field.clientHeight,
      scrollHeight: field.scrollHeight,
    }));
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
  });
  await step("close the editor", () => editor.press("Escape"));
});

test("given a long field when the autosave remounts the form then the field stays grown", async ({
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  await editBack(obsidian, longBack);

  // when
  await step("wait for the save", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain("line 29");
  });

  // then
  await step("the field stays grown", async () => {
    const editor = app.noteForm.field("Back");
    await expect(editor).toHaveValue(longBack);
    const metrics = await editor.evaluate((field) => ({
      clientHeight: field.clientHeight,
      scrollHeight: field.scrollHeight,
    }));
    const view = await app.readingScroll();
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
    expect(view.scrollHeight).toBeGreaterThan(view.clientHeight);
  });
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});
