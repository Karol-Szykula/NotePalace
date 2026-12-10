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
