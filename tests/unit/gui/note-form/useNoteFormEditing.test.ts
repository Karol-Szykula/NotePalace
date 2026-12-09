/**
 * @jest-environment jsdom
 *
 * The editing hook keeps a grace timer for blurs without a focus target; this
 * suite runs in jsdom to drive that timer.
 */
import { act, renderHook } from "@testing-library/react";
import type { FocusEvent } from "react";
import {
  clearPendingFocus,
  pendingFieldFor,
  rememberFocus,
  type NoteFormElement,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";
import { useNoteFormEditing } from "src/gui/note-form/useNoteFormEditing";

const formKey = "notes/example.md";
const graceMs = 2_000;

function refsFor(primary: NoteFormElement | null): NoteFormFieldRefs {
  return {
    primary: { current: primary },
    secondary: { current: null },
    tags: { current: null },
  };
}

function blurWithoutTarget(): FocusEvent<NoteFormElement> {
  return { relatedTarget: null } as FocusEvent<NoteFormElement>;
}

afterEach(() => {
  clearPendingFocus(formKey);
  jest.clearAllTimers();
  jest.useRealTimers();
  document.body.innerHTML = "";
});

describe("useNoteFormEditing", () => {
  test("given a blur grace timer when editing starts again then a newer pending focus survives", () => {
    // given
    jest.useFakeTimers();
    const flushSave = jest.fn();
    const refs = refsFor(null);
    const { result } = renderHook(() =>
      useNoteFormEditing({ flushSave, formKey, refs }),
    );
    act(() => {
      result.current.startEditing("primary");
    });
    act(() => {
      result.current.stopEditing(blurWithoutTarget());
    });
    act(() => {
      result.current.startEditing("primary");
    });
    const field = document.createElement("textarea");
    field.value = "typed";
    document.body.append(field);
    field.focus();
    refs.primary.current = field;
    rememberFocus(formKey, refs);

    // when
    act(() => {
      jest.advanceTimersByTime(graceMs);
    });

    // then
    expect(pendingFieldFor(formKey)).toBe("primary");
  });
});
