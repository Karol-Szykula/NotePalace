/**
 * Opens the same note-form note in two panes: the pane that started editing
 * keeps the host form and the other pane only shows its read view.
 */
import { expect, test } from "./fixtures";
import { formNoteTitle } from "./fixtures/vault";

test("given a note editing in one pane when the same note opens in another then the editor stays in its pane", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const layoutTolerance = 1;
  const draftBack = "pane-draft";

  await step("open the note", () => app.openNote(formNoteTitle));
  await step("edit the back", async () => {
    await app.noteForm.shows("4").click();
    await app.noteForm.field("Back").fill(draftBack);
  });

  // when
  await step("open the same note in another pane", () => app.splitNote());
  await step("both panes show a form", async () => {
    await expect(app.noteForm.paneForms).toHaveCount(2);
  });

  // then
  await step("the editor stays over the editing pane", async () => {
    await expect(app.noteForm.preview).toHaveCount(1);
    const placeholder = await app.noteForm.preview.boundingBox();
    const host = await app.noteForm.editorForm.boundingBox();
    expect(placeholder).not.toBeNull();
    expect(host).not.toBeNull();
    if (placeholder === null || host === null) {
      throw new Error("the editing pane and host are not laid out");
    }
    expect(Math.abs(host.x - placeholder.x)).toBeLessThanOrEqual(
      layoutTolerance,
    );
    expect(Math.abs(host.y - placeholder.y)).toBeLessThanOrEqual(
      layoutTolerance,
    );
    expect(Math.abs(host.width - placeholder.width)).toBeLessThanOrEqual(
      layoutTolerance,
    );
    expect(Math.abs(host.height - placeholder.height)).toBeLessThanOrEqual(
      layoutTolerance,
    );
    await expect(app.noteForm.field("Back")).toHaveValue(draftBack);
  });
  await step("close the editor", () =>
    app.noteForm.field("Back").press("Escape"),
  );
});
