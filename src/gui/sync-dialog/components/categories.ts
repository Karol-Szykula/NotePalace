import type { MessageKey } from "src/i18n";
import type {
  SyncDeckReport,
  SyncReport,
} from "src/services/commands/sync/report";

export type SyncCategoryId =
  | "conflicts"
  | "deletions"
  | "duplicateIds"
  | "enrolled"
  | "invalidFiles"
  | "missingMedia"
  | "needsMapping"
  | "newInAnki"
  | "newInVault"
  | "onlyInAnki"
  | "outsideRoot"
  | "skipped"
  | "upToDate"
  | "updatesPushed";

export interface SyncCategory {
  readonly count: (report: SyncReport) => number;
  readonly id: SyncCategoryId;
  readonly isOpenByDefault: boolean;
  readonly titleKey: MessageKey;
}

function deckTotal(
  report: SyncReport,
  read: (deck: SyncDeckReport) => number,
): number {
  return report.decks.reduce((total, deck) => total + read(deck), 0);
}

export const categories: readonly SyncCategory[] = [
  {
    count: (report) => deckTotal(report, (deck) => deck.conflicts),
    isOpenByDefault: true,
    id: "conflicts",
    titleKey: "syncDialog.categories.conflicts",
  },
  {
    count: (report) => report.invalid,
    isOpenByDefault: true,
    id: "invalidFiles",
    titleKey: "syncDialog.categories.invalidFiles",
  },
  {
    count: (report) => report.duplicated,
    isOpenByDefault: true,
    id: "duplicateIds",
    titleKey: "syncDialog.categories.duplicateIds",
  },
  {
    count: (report) => report.outsideRoot,
    isOpenByDefault: true,
    id: "outsideRoot",
    titleKey: "syncDialog.categories.outsideRoot",
  },
  {
    count: (report) => report.purgedRecords,
    isOpenByDefault: true,
    id: "deletions",
    titleKey: "syncDialog.categories.deletions",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.skippedUnmapped),
    isOpenByDefault: true,
    id: "needsMapping",
    titleKey: "syncDialog.categories.needsMapping",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.missing),
    isOpenByDefault: false,
    id: "missingMedia",
    titleKey: "syncDialog.categories.missingMedia",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.skippedImport),
    isOpenByDefault: false,
    id: "skipped",
    titleKey: "syncDialog.categories.skipped",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.created),
    isOpenByDefault: false,
    id: "newInVault",
    titleKey: "syncDialog.categories.newInVault",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.exported),
    isOpenByDefault: false,
    id: "newInAnki",
    titleKey: "syncDialog.categories.newInAnki",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.awaitingImport),
    isOpenByDefault: false,
    id: "onlyInAnki",
    titleKey: "syncDialog.categories.onlyInAnki",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.pushed),
    isOpenByDefault: false,
    id: "updatesPushed",
    titleKey: "syncDialog.categories.updatesPushed",
  },
  {
    count: (report) => report.enrolled,
    isOpenByDefault: false,
    id: "enrolled",
    titleKey: "syncDialog.categories.enrolled",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.upToDate),
    isOpenByDefault: false,
    id: "upToDate",
    titleKey: "syncDialog.categories.upToDate",
  },
];

export function hasSections(report: SyncReport): boolean {
  return categories.some((category) => category.count(report) > 0);
}
