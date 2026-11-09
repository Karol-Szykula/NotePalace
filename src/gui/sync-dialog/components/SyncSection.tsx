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
  return (
    <details className={syncDialogClasses.section} open={isOpenByDefault}>
      <summary className={syncDialogClasses.sectionHeader}>
        <span className={syncDialogClasses.sectionTitle}>{title}</span>
        <span className={syncDialogClasses.sectionCount}>{count}</span>
      </summary>
      <div className={syncDialogClasses.sectionRows}>
        {action === undefined ? null : (
          <div className={syncDialogClasses.sectionAction}>{action}</div>
        )}
        {children}
      </div>
    </details>
  );
}
