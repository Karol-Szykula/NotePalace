import type { JSX } from "react";
import { syncDialogClasses } from "../classes";

export interface SyncHeaderProps {
  readonly title: string;
}

export function SyncHeader({ title }: SyncHeaderProps): JSX.Element {
  return (
    <header className={syncDialogClasses.header}>
      <h2 className={syncDialogClasses.title}>{title}</h2>
    </header>
  );
}
