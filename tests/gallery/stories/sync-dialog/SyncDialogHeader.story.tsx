import type { JSX } from "react";
import { SyncDialogHeader } from "src/gui/sync/SyncDialogHeader";

export function Plain(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncDialogHeader />
    </div>
  );
}
