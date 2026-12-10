import { useEffect, useRef, type RefObject } from "react";
import { type SaveQueue } from "src/gui/note-form/save-queue";
import type { NoteFormData } from "src/entities/note-form-data";

const saveDebounceMs = 500;

interface EditorSaveTimerParams {
  readonly draft: RefObject<NoteFormData>;
  readonly hasPendingChange: RefObject<boolean>;
  readonly queue: SaveQueue;
}

interface EditorSaveTimer {
  readonly flushSave: () => void;
  readonly scheduleSave: () => void;
}

export function useEditorSaveTimer({
  draft,
  hasPendingChange,
  queue,
}: EditorSaveTimerParams): EditorSaveTimer {
  const timer = useRef<number | null>(null);

  function clearTimer(): void {
    if (timer.current === null) {
      return;
    }
    window.clearTimeout(timer.current);
    timer.current = null;
  }

  function scheduleSave(): void {
    clearTimer();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      queue.queue(draft.current);
    }, saveDebounceMs);
  }

  function flushSave(): void {
    clearTimer();
    if (!hasPendingChange.current) {
      return;
    }
    queue.queue(draft.current);
  }

  useEffect(() => {
    return () => {
      if (timer.current === null) {
        return;
      }
      clearTimer();
      queue.queue(draft.current);
    };
  }, [draft, queue]);

  return { flushSave, scheduleSave };
}
