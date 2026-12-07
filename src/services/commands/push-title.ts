import { ankiFieldNames } from "src/conf/constants";
import { plainText } from "src/services/notes/text";
import type { PushedNote } from "./push";

export function pushedNoteTitle(pushed: PushedNote): string {
  const front = pushed.note.fields[ankiFieldNames.front];
  return front === undefined ? pushed.file : plainText(front);
}
