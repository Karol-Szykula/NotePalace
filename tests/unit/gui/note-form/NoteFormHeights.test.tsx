/**
 * @jest-environment jsdom
 *
 * The note form locks the editor to the read field height, so this suite
 * measures the click and the remount.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import { clearPendingFocus } from "src/gui/note-form/focus-store";
import type { NoteFormData } from "src/entities/note-form-data";

const clickFormKey = "notes/heights-click.md";
const remountFormKey = "notes/heights-remount.md";
const saveDebounceMs = 500;
const fieldHeight = 300;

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
  formKey: string,
): ReturnType<typeof render> {
  return render(
    <BasicNoteForm
      data={data}
      formKey={formKey}
      onSave={(next) => Promise.resolve(next)}
      renderMarkdown={renderText}
    />,
  );
}

function fieldRect(): DOMRect {
  return {
    bottom: fieldHeight,
    height: fieldHeight,
    left: 0,
    right: 0,
    top: 0,
    width: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  };
}

beforeEach(() => {
  jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(fieldRect());
});

afterEach(() => {
  clearPendingFocus(clickFormKey);
  clearPendingFocus(remountFormKey);
  jest.restoreAllMocks();
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe("NoteFormHeights", () => {
  test("given a tall front when clicked then the editor keeps the read height", async () => {
    // given
    const data = formData();
    renderForm(data, clickFormKey);
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText(data.front));

    // then
    expect(screen.getByLabelText("Front").style.minHeight).toBe(
      `${fieldHeight}px`,
    );
  });

  test("given a tall front when the save remounts the form then the editor keeps the read height", async () => {
    // given
    jest.useFakeTimers();
    const data = formData();
    const nextFront = "What is 3+3?";
    const { unmount } = renderForm(data, remountFormKey);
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
    renderForm({ ...data, front: nextFront }, remountFormKey);

    // then
    expect(screen.getByLabelText("Front").style.minHeight).toBe(
      `${fieldHeight}px`,
    );
  });
});
