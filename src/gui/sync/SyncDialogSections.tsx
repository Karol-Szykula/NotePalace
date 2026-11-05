import type { JSX, ReactNode } from "react";
import { syncDialogClasses } from "./classes";

export interface SyncDialogSectionsProps {
  readonly children?: ReactNode;
}

export function SyncDialogSections({
  children,
}: SyncDialogSectionsProps): JSX.Element {
  return <div className={syncDialogClasses.body}>{children}</div>;
}
