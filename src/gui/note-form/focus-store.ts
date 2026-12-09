import type { RefObject } from "react";

export type NoteFormElement = HTMLInputElement | HTMLTextAreaElement;
export type NoteFormFieldKey = "primary" | "secondary" | "tags";

export interface NoteFormFieldRefs {
  primary: RefObject<NoteFormElement | null>;
  secondary: RefObject<NoteFormElement | null>;
  tags: RefObject<NoteFormElement | null>;
}

interface PendingFocus {
  end: number;
  formKey: string;
  height: number;
  key: NoteFormFieldKey;
  start: number;
}

const focusRetriesMs = [50, 250, 1_000];
let pendingFocus: PendingFocus | null = null;
let pointerDownListener: (() => void) | null = null;

function fieldElement(
  key: NoteFormFieldKey,
  refs: NoteFormFieldRefs,
): NoteFormElement | null {
  if (key === "primary") {
    return refs.primary.current;
  }
  if (key === "secondary") {
    return refs.secondary.current;
  }
  return refs.tags.current;
}

function activeKey(refs: NoteFormFieldRefs): NoteFormFieldKey | null {
  const active = document.activeElement;
  if (active === refs.primary.current) {
    return "primary";
  }
  if (active === refs.secondary.current) {
    return "secondary";
  }
  if (active === refs.tags.current) {
    return "tags";
  }
  return null;
}

function removePointerDownListener(): void {
  if (pointerDownListener === null) {
    return;
  }
  document.removeEventListener("pointerdown", pointerDownListener, true);
  pointerDownListener = null;
}

function forgetPendingFocus(): void {
  pendingFocus = null;
  removePointerDownListener();
}

function watchForPointerDown(): void {
  removePointerDownListener();
  pointerDownListener = forgetPendingFocus;
  document.addEventListener("pointerdown", pointerDownListener, {
    capture: true,
    once: true,
  });
}

export function focusField(
  key: NoteFormFieldKey,
  refs: NoteFormFieldRefs,
): void {
  fieldElement(key, refs)?.focus();
}

export function pendingFieldFor(formKey: string): NoteFormFieldKey | null {
  return pendingFocus?.formKey === formKey ? pendingFocus.key : null;
}

export function pendingHeightFor(
  formKey: string,
  key: NoteFormFieldKey,
): number | undefined {
  if (pendingFocus?.formKey !== formKey || pendingFocus.key !== key) {
    return undefined;
  }
  return pendingFocus.height;
}

export function clearPendingFocus(formKey: string): void {
  if (pendingFocus?.formKey === formKey) {
    forgetPendingFocus();
  }
}

export function rememberFocus(formKey: string, refs: NoteFormFieldRefs): void {
  const active = document.activeElement;
  if (
    !(active instanceof HTMLTextAreaElement) &&
    !(active instanceof HTMLInputElement)
  ) {
    return;
  }
  const key = activeKey(refs);
  if (key === null) {
    return;
  }
  pendingFocus = {
    end: active.selectionEnd ?? active.value.length,
    formKey,
    height: active.getBoundingClientRect().height,
    key,
    start: active.selectionStart ?? active.value.length,
  };
  watchForPointerDown();
}

export function focusPending(formKey: string, refs: NoteFormFieldRefs): void {
  if (pendingFocus?.formKey !== formKey) {
    return;
  }
  const waiting: PendingFocus = { ...pendingFocus };
  pendingFocus = waiting;
  const { end, key, start } = waiting;
  function focus(): void {
    if (pendingFocus !== waiting) {
      return;
    }
    const element = fieldElement(key, refs);
    if (element === null || document.activeElement === element) {
      return;
    }
    element.focus();
    element.setSelectionRange(start, end);
  }
  focus();
  const lastDelay = focusRetriesMs[focusRetriesMs.length - 1];
  for (const delay of focusRetriesMs) {
    window.setTimeout(() => {
      focus();
      if (delay === lastDelay && pendingFocus === waiting) {
        clearPendingFocus(formKey);
      }
    }, delay);
  }
}
