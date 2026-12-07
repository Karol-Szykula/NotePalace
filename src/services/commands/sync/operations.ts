import type { DeckPlan } from "src/services/commands/sync/decks";
import type { ExportDraft, PushedNote } from "src/services/commands/push";
import type { PlannedNoteDeletion } from "src/services/commands/sync/deletions";
import type { PlannedImport } from "src/services/commands/sync/import";
import {
  emptyDeckReport,
  type SyncDeckReport,
} from "src/services/commands/sync/report";
import {
  mergeBlockedModels,
  type PlannedBlockedNote,
  type PlannedConflict,
  type PlannedEnrollment,
} from "src/services/commands/sync/scan";

export interface PlannedOperations {
  blocked: Map<string, PlannedBlockedNote[]>;
  conflicts: PlannedConflict[];
  deckReports: SyncDeckReport[];
  enrollments: PlannedEnrollment[];
  exports: ExportDraft[];
  imports: PlannedImport[];
  noteDeletions: PlannedNoteDeletion[];
  purgedFromMissing: number;
  pushes: PushedNote[];
  untrackedMedia: number[];
}

export function emptyOperations(): PlannedOperations {
  return {
    blocked: new Map(),
    conflicts: [],
    deckReports: [],
    enrollments: [],
    exports: [],
    imports: [],
    noteDeletions: [],
    purgedFromMissing: 0,
    pushes: [],
    untrackedMedia: [],
  };
}

export function addDeckPlan(
  operations: PlannedOperations,
  plan: DeckPlan,
): void {
  mergeBlockedModels(operations.blocked, plan.blockedModels);
  operations.conflicts.push(...plan.conflicts);
  operations.deckReports.push(plan.planned.report);
  operations.pushes.push(...plan.planned.pushes);
  operations.enrollments.push(...plan.enrollments);
  operations.noteDeletions.push(...plan.noteDeletions);
  operations.purgedFromMissing += plan.purged;
  operations.untrackedMedia.push(...plan.untrackedMedia);
}

export function deckReportFor(
  operations: PlannedOperations,
  deckName: string,
): SyncDeckReport {
  const existing = operations.deckReports.find(
    (deck) => deck.deckName === deckName,
  );
  if (existing !== undefined) {
    return existing;
  }
  const report = emptyDeckReport(deckName);
  operations.deckReports.push(report);
  return report;
}
