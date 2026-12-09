/**
 * @jest-environment jsdom
 *
 * A pending note-form debounce flushes when the form unmounts, and a save that
 * already ran is not repeated by the unmount.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import type { NoteFormData } from "src/entities/note-form-data";

const saveDebounceMs = 500;

function formData(overrides: Partial<NoteFormData> = {}): NoteFormData {
  return {
    back: "4",
    extra: {},
    front: "What is 2+2?",
    id: 123,
    model: "Basic",
    tags: "math",
    ...overrides,
  };
}

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

function renderForm(
  data: NoteFormData,
  onSave: (next: NoteFormData) => Promise<NoteFormData | null>,
): ReturnType<typeof render> {
  return render(
    <BasicNoteForm data={data} onSave={onSave} renderMarkdown={renderText} />,
  );
}

describe("NoteFormUnmount", () => {
  test("given an edited front when the form unmounts before the debounce then saves the note", async () => {
    // given
    jest.useFakeTimers();
    const data = formData();
    const nextFront = "What is 3+3?";
    const saves: NoteFormData[] = [];
    const { unmount } = renderForm(data, (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(screen.getByText(data.front));
    const front = screen.getByLabelText("Front");
    await user.clear(front);
    await user.type(front, nextFront);

    // when
    unmount();
    await act(async () => {});

    // then
    expect(saves).toEqual([{ ...data, front: nextFront }]);
  });

  test("given an edited front when the debounce already saved and the form unmounts then saves once", async () => {
    // given
    jest.useFakeTimers();
    const data = formData();
    const nextFront = "What is 3+3?";
    const saves: NoteFormData[] = [];
    const { unmount } = renderForm(data, (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(screen.getByText(data.front));
    const front = screen.getByLabelText("Front");
    await user.clear(front);
    await user.type(front, nextFront);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(saveDebounceMs);
    });

    // when
    unmount();
    await act(async () => {});

    // then
    expect(saves).toEqual([{ ...data, front: nextFront }]);
  });
});
