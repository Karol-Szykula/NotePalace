import type { JSX, ReactNode } from "react";
import { t, type MessageKey } from "src/i18n";
import type {
  SyncDeckReport,
  SyncReport,
} from "src/services/commands/sync/report";
import { SyncSection } from "./SyncSection";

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
  | "outsideRoot"
  | "skipped"
  | "upToDate"
  | "updatesPushed";

export interface SyncDialogBodyProps {
  readonly report: SyncReport;
  readonly rows?: Partial<Record<SyncCategoryId, ReactNode>>;
}

interface Category {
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

const categories: readonly Category[] = [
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
    count: (report) => report.deleted,
    isOpenByDefault: true,
    id: "deletions",
    titleKey: "syncDialog.categories.deletions",
  },
  {
    count: (report) => deckTotal(report, (deck) => deck.skippedUnmapped),
    isOpenByDefault: false,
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
    count: (report) => deckTotal(report, (deck) => deck.awaitingImport),
    isOpenByDefault: false,
    id: "newInAnki",
    titleKey: "syncDialog.categories.newInAnki",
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

export function SyncDialogBody({
  report,
  rows = {},
}: SyncDialogBodyProps): JSX.Element {
  return (
    <>
      {categories
        .map((category) => ({ category, count: category.count(report) }))
        .filter(({ count }) => count > 0)
        .map(({ category, count }) => (
          <SyncSection
            count={count}
            isOpenByDefault={category.isOpenByDefault}
            key={category.id}
            title={t(category.titleKey)}
          >
            {rows[category.id]}
          </SyncSection>
        ))}
    </>
  );
}
