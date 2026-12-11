import { expect, test } from "@playwright/test";

test("given the basic read story when mounted then renders the front and the back", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/Read";

  // when
  const form = await mount(storyId);

  // then
  await expect(form.getByText("What is 2 + 2?")).toBeVisible();
  await expect(form.getByText("4", { exact: true })).toBeVisible();
  await expect(form.getByText("math", { exact: true })).toBeVisible();
});

test("given a field with an image when mounted then renders the image", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/ReadWithImage";

  // when
  const form = await mount(storyId);

  // then
  await expect(form.locator(".markdown-rendered img")).toBeVisible();
});

test("given a field with a list when mounted then renders the list items", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/ReadWithList";

  // when
  const form = await mount(storyId);

  // then
  await expect(form.getByRole("listitem")).toHaveCount(3);
});

test("given the read view when its front is clicked then shows only the front editor", async ({
  mount,
  page,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/WithEditorHost";
  const form = await mount(storyId);

  // when
  await form.getByText("Which device is this?").click();

  // then
  const editor = page
    .locator(".note-form-editor")
    .getByRole("textbox", { name: "Front", exact: true });
  await expect(editor).toHaveCount(1);
  await expect(editor).toHaveValue(
    "Which device is this?\n\n![[placeholder.svg]]",
  );
  await expect(
    page.locator(".note-form-editor").getByRole("textbox", { name: "Back" }),
  ).toHaveCount(0);
});

test("given a field with an image when its front is clicked then the fields below keep their place", async ({
  mount,
  page,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/WithEditorHost";
  const layoutTolerance = 1;
  const form = await mount(storyId);
  const back = form.getByText("4", { exact: true });
  const before = await back.boundingBox();

  // when
  await form.getByText("Which device is this?").click();
  await expect(
    page
      .locator(".note-form-editor")
      .getByRole("textbox", { name: "Front", exact: true }),
  ).toBeVisible();

  // then
  const after = await page
    .locator(".note-form-editor")
    .getByText("4", { exact: true })
    .boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  if (before === null || after === null) {
    throw new Error("the back field is not laid out");
  }
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(layoutTolerance);
});

test("given a short back when a long value is typed then the field and the form grow", async ({
  mount,
  page,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/WithEditorHost";
  const lines = Array.from({ length: 30 }, (_, index) => `line ${index}`);
  const longValue = lines.join("\n");
  const form = await mount(storyId);
  await form.getByText("4", { exact: true }).click();
  const editor = page
    .locator(".note-form-editor")
    .getByRole("textbox", { name: "Back", exact: true });
  const initial = await editor.boundingBox();
  const formBefore = await page
    .locator(".note-form-editor__form")
    .boundingBox();
  const placeholderBefore = await page
    .locator(".note-form-placeholder")
    .boundingBox();

  // when
  await editor.fill(longValue);

  // then
  const grown = await editor.boundingBox();
  const metrics = await editor.evaluate((field) => ({
    clientHeight: field.clientHeight,
    scrollHeight: field.scrollHeight,
  }));
  const formAfter = await page.locator(".note-form-editor__form").boundingBox();
  const placeholderAfter = await page
    .locator(".note-form-placeholder")
    .boundingBox();
  expect(initial).not.toBeNull();
  expect(grown).not.toBeNull();
  expect(formBefore).not.toBeNull();
  expect(formAfter).not.toBeNull();
  expect(placeholderBefore).not.toBeNull();
  expect(placeholderAfter).not.toBeNull();
  if (
    initial === null ||
    grown === null ||
    formBefore === null ||
    formAfter === null ||
    placeholderBefore === null ||
    placeholderAfter === null
  ) {
    throw new Error("the field or the form is not laid out");
  }
  expect(grown.height).toBeGreaterThan(initial.height);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
  expect(formAfter.height).toBeGreaterThan(formBefore.height);
  expect(placeholderAfter.height).toBeGreaterThan(placeholderBefore.height);
});

test("given a long back when the editor closes then the read field keeps the draft", async ({
  mount,
  page,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/WithEditorHost";
  const lines = Array.from({ length: 30 }, (_, index) => `line ${index}`);
  const longValue = lines.join("\n");
  const form = await mount(storyId);
  const field = form.locator('[data-note-form-field="secondary"]');
  const initial = await field.boundingBox();
  await form.getByText("4", { exact: true }).click();
  const editor = page
    .locator(".note-form-editor")
    .getByRole("textbox", { name: "Back", exact: true });
  await editor.fill(longValue);

  // when
  await editor.press("Escape");

  // then
  await expect(field).toContainText("line 29");
  const grown = await field.boundingBox();
  const metrics = await field.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(initial).not.toBeNull();
  expect(grown).not.toBeNull();
  if (initial === null || grown === null) {
    throw new Error("the read field is not laid out");
  }
  expect(grown.height).toBeGreaterThan(initial.height);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
  await expect(page.locator(".note-form-editor textarea")).toHaveCount(0);
});

test("given a long saved back when it is reopened and shortened then the field shrinks", async ({
  mount,
  page,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/WithEditorHost";
  const lines = Array.from({ length: 30 }, (_, index) => `line ${index}`);
  const longValue = lines.join("\n");
  const shortValue = "line 0\nline 1";
  const form = await mount(storyId);
  const field = form.locator('[data-note-form-field="secondary"]');
  await form.getByText("4", { exact: true }).click();
  const firstEditor = page
    .locator(".note-form-editor")
    .getByRole("textbox", { name: "Back", exact: true });
  await firstEditor.fill(longValue);
  await firstEditor.press("Escape");
  await expect(field).toContainText("line 29");
  await field.click();
  const reopened = page
    .locator(".note-form-editor")
    .getByRole("textbox", { name: "Back", exact: true });
  const initial = await reopened.boundingBox();
  const formBefore = await page
    .locator(".note-form-editor__form")
    .boundingBox();

  // when
  await reopened.fill(shortValue);

  // then
  const shrunk = await reopened.boundingBox();
  const formAfter = await page.locator(".note-form-editor__form").boundingBox();
  const metrics = await reopened.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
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
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight);
});

test("given a failing renderer when mounted then shows the render error", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/BasicNoteForm/ReadWithError";

  // when
  const form = await mount(storyId);

  // then
  await expect(
    form.getByText("Error: could not render the field."),
  ).toHaveCount(2);
});

test("given the cloze story when mounted then renders its text", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/ClozeNoteForm/Read";

  // when
  const form = await mount(storyId);

  // then
  await expect(
    form.getByText("The capital of France is {{c1::Paris}}."),
  ).toBeVisible();
});

test("given a failing cloze renderer when mounted then shows the render error", async ({
  mount,
}) => {
  // given
  const storyId = "note-form/ClozeNoteForm/ReadWithError";

  // when
  const form = await mount(storyId);

  // then
  await expect(
    form.getByText("Error: could not render the field."),
  ).toHaveCount(2);
});
