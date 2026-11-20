import { useId, useState } from "react";
import type { JSX, ReactNode } from "react";
import {
  NoteDetails,
  type NoteDetailsData,
} from "@shared/components/NoteDetails";
import {
  StatusChip,
  type StatusChipProps,
} from "@shared/components/StatusChip";
import { syncDialogClasses } from "../classes";

export interface SyncNoteRowProps {
  readonly action?: ReactNode | undefined;
  readonly chip: StatusChipProps;
  readonly details?: NoteDetailsData | undefined;
  readonly isExpandedByDefault?: boolean | undefined;
  readonly title: string;
}

export function SyncNoteRow({
  action,
  chip,
  details,
  isExpandedByDefault = false,
  title,
}: SyncNoteRowProps): JSX.Element {
  const [isExpanded, setIsExpanded] = useState(isExpandedByDefault);
  const detailsId = useId();

  const onToggle = (): void => {
    setIsExpanded((current) => !current);
  };

  const line = (
    <>
      <span className={syncDialogClasses.rowLabel}>
        <span className={syncDialogClasses.rowTitle} title={title}>
          {title}
        </span>
      </span>
      <StatusChip {...chip} />
    </>
  );

  return (
    <div className={syncDialogClasses.row}>
      {details === undefined ? (
        <div className={syncDialogClasses.rowStatic}>{line}</div>
      ) : (
        <button
          aria-controls={detailsId}
          aria-expanded={isExpanded}
          className={syncDialogClasses.rowTrigger}
          onClick={onToggle}
          type="button"
        >
          {line}
        </button>
      )}
      {action === undefined ? null : (
        <div className={syncDialogClasses.rowAction}>{action}</div>
      )}
      {details === undefined ? null : (
        <div
          className={syncDialogClasses.rowDetails}
          hidden={!isExpanded}
          id={detailsId}
        >
          <NoteDetails data={details} />
        </div>
      )}
    </div>
  );
}
