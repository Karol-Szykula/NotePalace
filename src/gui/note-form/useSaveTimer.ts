import { useEffect, useRef, type RefObject } from "react";
import {
  rememberFocus,
  type NoteFormFieldRefs,
} from "src/gui/note-form/focus-store";
import { type SaveQueue } from "src/gui/note-form/save-queue";
import type { NoteFormData } from "src/entities/note-form-data";

const saveDebounceMs = 500;

interface SaveTimerParams {
  readonly draft: RefObject<NoteFormData>;
  readonly formKey: string;
  readonly hasPendingChange: RefObject<boolean>;
  readonly queue: SaveQueue;
  readonly refs: NoteFormFieldRefs;
}

interface SaveTimer {
  readonly flushSave: () => void;
  readonly scheduleSave: () => void;
}

export function useSaveTimer({
  draft,
  formKey,
  hasPendingChange,
  queue,
  refs,
}: SaveTimerParams): SaveTimer {
  const timer = useRef<number | null>(null);

  function scheduleSave(): void {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    timer.current = window.setTimeout(() => {
      timer.current = null;
      rememberFocus(formKey, refs);
      queue.queue(draft.current);
    }, saveDebounceMs);
  }

  function flushSave(): void {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!hasPendingChange.current) {
      return;
    }
    rememberFocus(formKey, refs);
    queue.queue(draft.current);
  }

  useEffect(() => {
    return () => {
      if (timer.current === null) {
        return;
      }
      window.clearTimeout(timer.current);
      timer.current = null;
      queue.queue(draft.current);
    };
  }, [draft, queue]);

  return { flushSave, scheduleSave };
}
