/**
 * @jest-environment jsdom
 *
 * The focus store listens to document events and moves the selection, so this
 * suite runs in jsdom.
 */
import {
  clearPendingFocus,
  focusPending,
  pendingFieldFor,
  rememberFocus,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";

const formKey = "notes/example.md";
const caretStart = 2;
const caretEnd = 4;

function elementWithCaret(value: string): HTMLTextAreaElement {
  const textarea = document.createElement("textarea");
  textarea.value = value;
  document.body.append(textarea);
  textarea.focus();
  textarea.setSelectionRange(caretStart, caretEnd);
  return textarea;
}

function refsFor(primary: HTMLTextAreaElement | null): NoteFormFieldRefs {
  return {
    primary: { current: primary },
    secondary: { current: null },
    tags: { current: null },
  };
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  clearPendingFocus(formKey);
  jest.clearAllTimers();
  jest.useRealTimers();
  document.body.innerHTML = "";
});

describe("focus-store", () => {
  test("given a remembered field when the pointer goes down then forgets the pending focus", () => {
    // given
    const field = elementWithCaret("typed");
    rememberFocus(formKey, refsFor(field));

    // when
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));

    // then
    expect(pendingFieldFor(formKey)).toBeNull();
  });

  test("given a remembered field when focus is restored then focuses it at the saved selection", () => {
    // given
    const source = elementWithCaret("typed");
    rememberFocus(formKey, refsFor(source));
    const restored = document.createElement("textarea");
    restored.value = "typed";
    document.body.append(restored);

    // when
    focusPending(formKey, refsFor(restored));

    // then
    expect(document.activeElement).toBe(restored);
    expect([restored.selectionStart, restored.selectionEnd]).toEqual([
      caretStart,
      caretEnd,
    ]);
  });

  test("given a restored field when a retry runs after the caret moved then keeps the caret", () => {
    // given
    const source = elementWithCaret("typed");
    rememberFocus(formKey, refsFor(source));
    const restored = document.createElement("textarea");
    restored.value = "typed";
    document.body.append(restored);
    focusPending(formKey, refsFor(restored));
    const movedCaret = 5;
    restored.setSelectionRange(movedCaret, movedCaret);

    // when
    jest.advanceTimersByTime(250);

    // then
    expect([restored.selectionStart, restored.selectionEnd]).toEqual([
      movedCaret,
      movedCaret,
    ]);
  });

  test("given a remembered field when a newer focus replaces it then the older retry keeps the newer focus", () => {
    // given
    const first = elementWithCaret("first");
    rememberFocus(formKey, refsFor(first));
    focusPending(formKey, refsFor(first));
    const second = document.createElement("textarea");
    second.value = "second";
    document.body.append(second);
    second.focus();
    const newerCaret = 3;
    second.setSelectionRange(newerCaret, newerCaret);
    rememberFocus(formKey, refsFor(second));

    // when
    jest.advanceTimersByTime(1_000);

    // then
    expect(document.activeElement).toBe(second);
    expect(pendingFieldFor(formKey)).toBe("primary");
    expect([second.selectionStart, second.selectionEnd]).toEqual([
      newerCaret,
      newerCaret,
    ]);
  });
});
