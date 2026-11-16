import type { DeckPlan, PlannedDeck } from "src/services/commands/sync/decks";
import type { PlannedImport } from "src/services/commands/sync/import";
import {
  emptyDeckReport,
  type SyncDeckReport,
} from "src/services/commands/sync/report";
import {
  recordBlockedModel,
  type PlannedEnrollment,
} from "src/services/commands/sync/scan";

export interface PlannedOperations {
  blocked: Map<string, number>;
  decks: PlannedDeck[];
  enrollments: PlannedEnrollment[];
  forgets: number[];
  imports: PlannedImport[];
  purgedFromMissing: number;
  untrackedMedia: number[];
}

export function emptyOperations(): PlannedOperations {
  return {
    blocked: new Map(),
    decks: [],
    enrollments: [],
    forgets: [],
    imports: [],
    purgedFromMissing: 0,
    untrackedMedia: [],
  };
}

export function addDeckPlan(
  operations: PlannedOperations,
  plan: DeckPlan,
): void {
  for (const blockedModel of plan.blockedModels) {
    recordBlockedModel(
      operations.blocked,
      blockedModel.modelName,
      blockedModel.count,
    );
  }
  operations.decks.push(plan.planned);
  operations.enrollments.push(...plan.enrollments);
  operations.forgets.push(...plan.forgets);
  operations.purgedFromMissing += plan.purged;
  operations.untrackedMedia.push(...plan.untrackedMedia);
}

export function importReportFor(
  operations: PlannedOperations,
  deckName: string,
): SyncDeckReport {
  const existing = operations.decks.find((deck) => deck.deckName === deckName);
  if (existing !== undefined) {
    return existing.report;
  }
  const report = emptyDeckReport(deckName);
  operations.decks.push({ deckName, pushes: [], report });
  return report;
}
