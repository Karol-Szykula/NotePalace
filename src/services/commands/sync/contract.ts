import type {
  PlannedNoteDeletion,
  PlannedVaultDeletion,
} from "src/services/commands/sync/deletions";
import type { BlockIdFill } from "src/services/commands/sync/fill";
import type { ExportDraft, PushedNote } from "src/services/commands/push";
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
  enrollments: PlannedEnrollment[];
  exports: ExportDraft[];
  imports: PlannedImport[];
  noteDeletions: PlannedNoteDeletion[];
  pushes: PushedNote[];
  report: SyncReport;
  untrackedMedia: number[];
  vaultDeletions: PlannedVaultDeletion[];
}
