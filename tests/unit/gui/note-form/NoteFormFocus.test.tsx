/**
 * @jest-environment jsdom
 *
 * The note form remounts after each save; this suite renders that remount and
 * checks the focus store keeps the caret or respects the user's pointer.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import { clearPendingFocus } from "src/gui/note-form/focus-store";
import type { NoteFormData } from "src/entities/note-form-data";

const formKey = "notes/example.md";
const saveDebounceMs = 500;
const savedFront = "What is 3+3?";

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

function renderForm(data: NoteFormData): ReturnType<typeof render> {
  return render(
    <BasicNoteForm
      data={data}
      formKey={formKey}
      onSave={(next) => Promise.resolve(next)}
      renderMarkdown={renderText}
    />,
  );
}

async function editFront(data: NoteFormData, front: string): Promise<void> {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.click(screen.getByText(data.front));
  const field = screen.getByLabelText("Front");
  await user.clear(field);
  await user.type(field, front);
}

afterEach(() => {
  clearPendingFocus(formKey);
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe("NoteFormFocus", () => {
  test("given a front edited with the caret in the middle when the form remounts then restores the caret", async () => {
    // given
    jest.useFakeTimers();
    const caret = 5;
    const data = formData();
    const { unmount } = renderForm(data);
    await editFront(data, savedFront);
    const front = screen.getByLabelText("Front") as HTMLTextAreaElement;
    front.setSelectionRange(caret, caret);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(saveDebounceMs);
    });

    // when
    unmount();
    renderForm({ ...data, front: savedFront });

    // then
    const restored = screen.getByLabelText("Front") as HTMLTextAreaElement;
    expect(document.activeElement).toBe(restored);
    expect([restored.selectionStart, restored.selectionEnd]).toEqual([
      caret,
      caret,
    ]);
  });

  test("given a saved front when the pointer goes down before the remount then keeps the form read", async () => {
    // given
    jest.useFakeTimers();
    const data = formData();
    const { unmount } = renderForm(data);
    await editFront(data, savedFront);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(saveDebounceMs);
    });

    // when
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    unmount();
    renderForm({ ...data, front: savedFront });

    // then
    expect(screen.queryByLabelText("Front")).not.toBeInTheDocument();
    expect(screen.getByText(savedFront)).toBeInTheDocument();
  });

  test("given a saved front when focus moves to another control then the remount keeps the form read", async () => {
    // given
    jest.useFakeTimers();
    const data = formData();
    const { unmount } = render(
      <>
        <BasicNoteForm
          data={data}
          formKey={formKey}
          onSave={(next) => Promise.resolve(next)}
          renderMarkdown={renderText}
        />
        <button type="button">Next</button>
      </>,
    );
    await editFront(data, savedFront);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(saveDebounceMs);
    });
    const next = screen.getByRole("button", { name: "Next" });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    // when
    await user.tab();
    const hasMovedFocus = next === document.activeElement;
    unmount();
    renderForm({ ...data, front: savedFront });

    // then
    expect(hasMovedFocus).toBe(true);
    expect(screen.queryByLabelText("Front")).not.toBeInTheDocument();
    expect(screen.getByText(savedFront)).toBeInTheDocument();
  });
});
