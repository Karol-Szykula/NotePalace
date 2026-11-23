import { ankiFieldNames } from "src/conf/constants";
import type { PushedNote } from "./push";

export function pushedNoteTitle(pushed: PushedNote): string {
  return pushed.note.fields[ankiFieldNames.front] ?? pushed.file;
}
