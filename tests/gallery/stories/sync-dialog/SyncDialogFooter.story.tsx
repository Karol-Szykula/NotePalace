import type { JSX } from "react";
import { SyncDialogFooter } from "src/gui/sync/SyncDialogFooter";

export function Plain(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncDialogFooter onClose={() => undefined} />
    </div>
  );
}
