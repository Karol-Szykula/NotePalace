import type { PlannedDeletion } from "src/services/commands/sync/deletions";
import type { BlockIdFill } from "src/services/commands/sync/fill";
import type { PushedNote } from "src/services/commands/push";
import type { PlannedImport } from "src/services/commands/sync/import";
import type {
  PlannedEnrollment,
  PlannedBlockedModel,
  PlannedConflict,
} from "src/services/commands/sync/scan";
import type { SyncReport } from "src/services/commands/sync/report";

export interface SyncPlan {
  blockedModels: PlannedBlockedModel[];
  blockIdFills: BlockIdFill[];
  conflicts: PlannedConflict[];
  deletions: PlannedDeletion[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  imports: PlannedImport[];
  pushes: PushedNote[];
  report: SyncReport;
  untrackedMedia: number[];
}
