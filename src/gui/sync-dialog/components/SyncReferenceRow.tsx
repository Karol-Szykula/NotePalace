import type { JSX } from "react";
import { syncDialogClasses } from "../classes";

export interface SyncReferenceRowProps {
  readonly label: string;
  readonly references: readonly string[];
}

export function SyncReferenceRow({
  label,
  references,
}: SyncReferenceRowProps): JSX.Element {
  return (
    <div className={syncDialogClasses.referenceRow}>
      <span className={syncDialogClasses.referenceLabel}>{label}</span>
      <ul className={syncDialogClasses.referenceList}>
        {references.map((reference) => (
          <li className={syncDialogClasses.referenceItem} key={reference}>
            {reference}
          </li>
        ))}
      </ul>
    </div>
  );
}
