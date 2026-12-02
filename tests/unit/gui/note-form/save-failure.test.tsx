/**
 * @jest-environment jsdom
 *
 * A failed save surfaces to the reader and never passes for a saved edit.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { noteShapeFor } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";
import { NoteFormFields } from "src/gui/note-form/NoteFormFields";
import { t } from "src/i18n";

const formData: NoteFormData = {
  back: "A",
  extra: {},
  front: "Q",
  id: 101,
  model: "Basic",
  tags: "math",
};

const shape = noteShapeFor(formData.model);

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

function renderForm(
  onSave: (next: NoteFormData) => Promise<NoteFormData | null>,
): void {
  render(
    <NoteFormFields
      data={formData}
      onSave={onSave}
      renderMarkdown={renderText}
      shape={shape}
    />,
  );
}

async function editFront(value: string): Promise<void> {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: t("noteForm.edit") }));
  const front = await screen.findByLabelText(t("noteForm.front"));
  await user.clear(front);
  await user.type(front, value);
  await user.tab();
}

function rejectSave(): Promise<NoteFormData | null> {
  return Promise.reject(new Error("disk full"));
}

function skipSave(): Promise<NoteFormData | null> {
  return Promise.resolve(null);
}

test("given a save that rejects when a field blurs then the error is shown", async () => {
  // given
  renderForm(rejectSave);

  // when
  await editFront("Q2");

  // then
  expect(await screen.findByText(t("noteForm.saveFailed"))).toBeInTheDocument();
});

test("given a save that reports no write when a field blurs then the error is shown", async () => {
  // given
  renderForm(skipSave);

  // when
  await editFront("Q2");

  // then
  expect(await screen.findByText(t("noteForm.saveFailed"))).toBeInTheDocument();
});
