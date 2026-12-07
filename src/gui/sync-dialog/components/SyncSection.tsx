import { useId } from "react";
import type { JSX, ReactNode } from "react";
import { syncDialogClasses } from "../classes";

export interface SyncSectionProps {
  readonly action?: ReactNode;
  readonly children?: ReactNode;
  readonly count: number;
  readonly isOpenByDefault?: boolean;
  readonly title: string;
}

export function SyncSection({
  action,
  children,
  count,
  isOpenByDefault = false,
  title,
}: SyncSectionProps): JSX.Element {
  const titleId = useId();
  const countId = useId();
  const labelledBy = action === undefined ? undefined : `${titleId} ${countId}`;

  return (
    <details className={syncDialogClasses.section} open={isOpenByDefault}>
      <summary
        aria-labelledby={labelledBy}
        className={syncDialogClasses.sectionHeader}
      >
        <span className={syncDialogClasses.sectionHeading}>
          <span className={syncDialogClasses.sectionTitle} id={titleId}>
            {title}
          </span>
          <span className={syncDialogClasses.sectionCount} id={countId}>
            {count}
          </span>
        </span>
        {action}
      </summary>
      <div className={syncDialogClasses.sectionRows}>{children}</div>
    </details>
  );
}
