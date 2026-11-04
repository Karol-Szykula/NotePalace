import type { JSX } from "react";
import { syncDialogClasses } from "./classes";
import { SyncDialogFooter } from "./SyncDialogFooter";
import { SyncDialogHeader } from "./SyncDialogHeader";

export interface SyncDialogProps {
  readonly onClose: () => void;
}

export function SyncDialog({ onClose }: SyncDialogProps): JSX.Element {
  return (
    <div className={syncDialogClasses.dialog}>
      <SyncDialogHeader />
      <div className={syncDialogClasses.body} />
      <SyncDialogFooter onClose={onClose} />
    </div>
  );
}
