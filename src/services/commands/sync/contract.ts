import type { PlannedDeletion } from "src/services/commands/sync/deletions";
import type { BlockIdFill } from "src/services/commands/sync/fill";
import type { PlannedDeck } from "src/services/commands/sync/decks";
import type { PlannedEnrollment } from "src/services/commands/sync/scan";
import type { SyncReport } from "src/services/commands/sync/report";

export interface SyncPlan {
  blockIdFills: BlockIdFill[];
  decks: PlannedDeck[];
  deletions: PlannedDeletion[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  report: SyncReport;
  untrackedMedia: number[];
}
