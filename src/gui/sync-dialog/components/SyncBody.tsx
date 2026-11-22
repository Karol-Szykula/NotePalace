import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import type { NoteDetailsData } from "@shared/components/NoteDetails";
import type { StatusChipProps } from "@shared/components/StatusChip";
import type { ConflictChoice } from "src/entities/conflict-choice";
import { plural, t, type MessageKey } from "src/i18n";
import type {
  SyncDeckReport,
  SyncReport,
} from "src/services/commands/sync/report";
import { SyncConflictChoice } from "./SyncConflictChoice";
import {
  SyncDeletionConfirmation,
  type DeletionConfirmation,
} from "./SyncDeletionConfirmation";
import { syncDialogClasses } from "../classes";
import { SyncNoteRow } from "./SyncNoteRow";
import { SyncReferenceRow } from "./SyncReferenceRow";
import { SyncSection } from "./SyncSection";

type SyncCategoryId =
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

interface SyncNoteRowData {
  readonly chip: StatusChipProps;
  readonly choice?: { readonly value?: ConflictChoice | undefined } | undefined;
  readonly details?: NoteDetailsData | undefined;
  readonly id: string;
  readonly isExpandedByDefault?: boolean | undefined;
  readonly noteId?: number | undefined;
  readonly title: string;
}

type ConflictChoiceHandler = (noteId: number, choice: ConflictChoice) => void;

interface SyncReferenceRowData {
  readonly id: string;
  readonly label: string;
  readonly references: readonly string[];
}

interface SyncGroupRowData {
  readonly count: number;
  readonly id: string;
  readonly rows: readonly SyncRowData[];
  readonly title: string;
}

type SyncRowData =
  | ({ readonly kind: "note" } & SyncNoteRowData)
  | ({ readonly kind: "reference" } & SyncReferenceRowData)
  | ({ readonly kind: "group" } & SyncGroupRowData);

export type SyncRows = Partial<Record<SyncCategoryId, readonly SyncRowData[]>>;

export interface SyncBodyProps {
  readonly deletionConfirmations?: readonly DeletionConfirmation[] | undefined;
  readonly onConflictChoice?: ConflictChoiceHandler | undefined;
  readonly onMapFields?: (() => void) | undefined;
  readonly report: SyncReport;
  readonly rows?: SyncRows | undefined;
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

export function hasSections(report: SyncReport): boolean {
  return categories.some((category) => category.count(report) > 0);
}

function reportRows(
  report: SyncReport,
  category: SyncCategoryId,
): readonly SyncRowData[] {
  switch (category) {
    case "invalidFiles":
      return report.invalidFiles.map((file) => ({
        id: file.path,
        kind: "reference",
        label: file.path,
        references: [plural("syncDialog.invalidBlocks", file.blocks)],
      }));
    case "duplicateIds":
      return report.duplicates.map((duplicate) => ({
        id: `note-${duplicate.noteId}`,
        kind: "reference",
        label: t("syncDialog.noteId", { id: duplicate.noteId }),
        references: duplicate.paths,
      }));
    default:
      return [];
  }
}

function sectionAction(
  category: Category,
  onMapFields: (() => void) | undefined,
): JSX.Element | undefined {
  if (category.id !== "needsMapping" || onMapFields === undefined) {
    return undefined;
  }
  return (
    <Button className={syncDialogClasses.mapFields} onClick={onMapFields}>
      {t("syncDialog.mapFields")}
    </Button>
  );
}

function sectionConfirmations(
  category: Category,
  deletionConfirmations: readonly DeletionConfirmation[] | undefined,
): JSX.Element | undefined {
  if (category.id !== "deletions" || !deletionConfirmations?.length) {
    return undefined;
  }
  return (
    <div className={syncDialogClasses.sectionConfirmation}>
      {deletionConfirmations.map((confirmation) => (
        <SyncDeletionConfirmation
          confirmation={confirmation}
          key={confirmation.kind}
        />
      ))}
    </div>
  );
}

function conflictChoiceHandler(
  noteId: number | undefined,
  onConflictChoice: ConflictChoiceHandler | undefined,
): (choice: ConflictChoice) => void {
  const isChoiceWired = noteId !== undefined && onConflictChoice !== undefined;
  if (!isChoiceWired) {
    return (): void => undefined;
  }
  return (choice: ConflictChoice): void => {
    onConflictChoice(noteId, choice);
  };
}

function rowElement(
  row: SyncRowData,
  onConflictChoice: ConflictChoiceHandler | undefined,
): JSX.Element {
  switch (row.kind) {
    case "note": {
      const onChange = conflictChoiceHandler(row.noteId, onConflictChoice);
      return (
        <SyncNoteRow
          action={
            row.choice === undefined ? undefined : (
              <SyncConflictChoice
                onChange={onChange}
                value={row.choice.value}
              />
            )
          }
          chip={row.chip}
          details={row.details}
          isExpandedByDefault={row.isExpandedByDefault}
          key={row.id}
          title={row.title}
        />
      );
    }
    case "reference":
      return (
        <SyncReferenceRow
          key={row.id}
          label={row.label}
          references={row.references}
        />
      );
    case "group":
      return (
        <SyncSection count={row.count} key={row.id} title={row.title}>
          {row.rows.map((childRow) => rowElement(childRow, onConflictChoice))}
        </SyncSection>
      );
  }
}

export function SyncBody({
  deletionConfirmations,
  onConflictChoice,
  onMapFields,
  report,
  rows = {},
}: SyncBodyProps): JSX.Element | null {
  if (!hasSections(report)) {
    return null;
  }

  return (
    <div className={syncDialogClasses.body}>
      {categories
        .map((category) => ({ category, count: category.count(report) }))
        .filter(({ count }) => count > 0)
        .map(({ category, count }) => (
          <SyncSection
            action={sectionAction(category, onMapFields)}
            count={count}
            isOpenByDefault={category.isOpenByDefault}
            key={category.id}
            title={t(category.titleKey)}
          >
            {sectionConfirmations(category, deletionConfirmations)}
            {(rows[category.id] ?? reportRows(report, category.id)).map((row) =>
              rowElement(row, onConflictChoice),
            )}
          </SyncSection>
        ))}
    </div>
  );
}
