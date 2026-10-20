import { decisionActFor, isInScope } from "src/services/notes/decision-table";
import type {
  NoteLifecycleEvent,
  NoteLifecycleStatus,
} from "src/services/notes/lifecycle";

export function syncActFor(status: NoteLifecycleStatus): NoteLifecycleEvent {
  const act = decisionActFor("sync", status);
  if (!isInScope(act)) {
    throw new Error(`Sync cannot handle ${status}`);
  }
  return act;
}
