/**
 * Runs the note form inside a real Obsidian: one vault, one note-form block,
 * opened from the file explorer in reading mode. Fields edit in place and
 * autosave without blur. Screenshots stop above the status bar, where
 * Obsidian's word count and `startAnkiStatusPolling` write on their own
 * schedule.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

test("given a vault with a note-form block when the user opens the note then the form is rendered", async ({
  obsidian,
}) => {
  const { app, step } = obsidian;

  await step("click the note in the file explorer", () =>
    app.openNote(formNoteTitle),
  );
  await step("the note opens in reading mode", async () => {
    await expect(app.activeTab).toContainText(formNoteTitle);
    await expect(app.readingView).toBeVisible();
  });
  await step("the form shows the note fields", async () => {
    await expect(app.noteForm.shows("What is 2 + 2?")).toBeVisible();
    await expect(app.noteForm.shows("math")).toBeVisible();
  });
});

test("given an edited back when the autosave runs then the block and the view hold it", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedBack = "6";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(savedBack);
  });
  await step("wait for the autosave and leave the field", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toMatch(/back:\s*"?6"?/u);
    await app.noteForm.field("Back").press("Escape");
  });
  await step("the block holds the saved back", async () => {
    const source = await readFile(notePath, "utf8");
    expect(source).toMatch(/back:\s*"?6"?/u);
  });
  await step("the view shows the saved back", async () => {
    await expect(app.noteForm.shows(savedBack)).toBeVisible();
  });
});

test("given a read note-form when the back field is edited without blur then the save keeps it focused", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("the form starts rendered", async () => {
    await expect(app.noteForm.root.locator("textarea")).toHaveCount(0);
    await expect(app.noteForm.shows("4")).toBeVisible();
  });

  await step("click the rendered back", () => app.noteForm.shows("4").click());
  const back = app.noteForm.field("Back");
  await step("the back field becomes a textarea", async () => {
    await expect(back).toBeVisible();
    await expect(app.noteForm.editorRoot.locator("textarea")).toHaveCount(1);
  });

  await step("type without blurring the field", () => back.fill("spike"));
  await step("start sampling the field focus", () =>
    app.startFocusSampling("#note-form-back"),
  );
  await step("the textarea has focus before the save", () =>
    expect(back).toBeFocused(),
  );
  await step("wait for the debounce and the file write", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain("spike");
  });
  await step("the field is still the only editor and is focused", async () => {
    await expect(app.noteForm.editorRoot.locator("textarea")).toHaveCount(1);
    await expect(app.noteForm.editorRoot.locator("input")).toHaveCount(0);
    await expect(back).toBeFocused();
  });
  await step("the field never lost focus during the save", async () => {
    const samples = await app.stopFocusSampling();
    expect(samples.length).toBeGreaterThan(0);
    expect(
      samples.filter((sample) => !sample.connected || !sample.focused),
    ).toEqual([]);
  });
  await step("the next character still lands", async () => {
    await back.press("End");
    await back.type("!");
    await expect(back).toHaveValue("spike!");
  });
});

test("given a saved back when Obsidian moves focus then the editor takes it back", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedBack = "focus";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(savedBack);
  });
  const back = app.noteForm.field("Back");
  await step("wait for the save", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain(savedBack);
  });
  await step("move focus away", () =>
    back.evaluate((element) => {
      element.blur();
    }),
  );
  await step("the editor keeps the field", async () => {
    await expect(back).toBeVisible();
    await expect(back).toBeFocused();
    await expect(app.noteForm.preview.locator("textarea")).toHaveCount(0);
  });
  await step("the next character lands", async () => {
    await back.press("End");
    await back.type("!");
    await expect(back).toHaveValue("focus!");
  });
});

test("given an edited back when the save runs then the rest of the form stays in the host", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedBack = "stable";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(savedBack);
  });
  await step("start sampling the host form", () =>
    app.startPresenceSampling(".note-form-editor__form"),
  );
  await step("wait for the save", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain(savedBack);
  });
  const samples = await app.stopPresenceSampling();
  await step("the host form stayed", async () => {
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.filter((sample) => !sample.connected)).toEqual([]);
    await expect(
      app.noteForm.editorRoot.getByText("What is 2 + 2?"),
    ).toBeVisible();
    await expect(
      app.noteForm.editorRoot.getByText("math", { exact: true }),
    ).toBeVisible();
  });
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});

test("given a read note-form when a field is clicked then the form keeps its box", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const layoutTolerance = 1;

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("the form starts rendered", async () => {
    await expect(app.noteForm.shows("4")).toBeVisible();
  });
  const before = await app.noteForm.root.boundingBox();

  // when
  await step("click the back field", () => app.noteForm.shows("4").click());

  // then
  await step("the form keeps its box", async () => {
    await expect(app.noteForm.field("Back")).toBeVisible();
    const after = await app.noteForm.root.boundingBox();
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    if (before === null || after === null) {
      throw new Error("the form is not laid out");
    }
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(layoutTolerance);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(layoutTolerance);
    expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(
      layoutTolerance,
    );
    expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(
      layoutTolerance,
    );
  });
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});

test("given the host editing the back when the front is clicked then the editor switches fields", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedBack = "draft back";
  const savedFront = "draft front";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(savedBack);
  });
  await step("click the front in the host", async () => {
    await app.noteForm.editorRoot.getByText("What is 2 + 2?").click();
  });
  await step("the front editor replaces the back editor", async () => {
    await expect(app.noteForm.field("Front")).toBeVisible();
    await expect(app.noteForm.field("Back")).toHaveCount(0);
    await expect(
      app.noteForm.editorRoot.getByText(savedBack, { exact: true }),
    ).toBeVisible();
  });
  await step("edit the front and save", async () => {
    await app.noteForm.field("Front").fill(savedFront);
    await app.noteForm.field("Front").press("Escape");
  });
  await step("the block holds both fields", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain(savedFront);
    const source = await readFile(notePath, "utf8");
    expect(source).toContain(savedBack);
    expect(source).toContain(savedFront);
  });
});

test("given an edited front when the note closes before the debounce then the block holds it", async ({
  obsidian,
}) => {
  const { app, step, vault } = obsidian;
  const notePath = path.join(vault.path, `${formNoteTitle}.md`);
  const savedFront = "closed-edit";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the front and close the note", async () => {
    await app.noteForm.shows("What is 2 + 2?").click();
    await app.noteForm.field("Front").fill(savedFront);
    await app.closeNote();
  });
  await step("the block holds the saved front", async () => {
    await expect
      .poll(async () => readFile(notePath, "utf8"), { timeout: 5_000 })
      .toContain(savedFront);
  });
});
