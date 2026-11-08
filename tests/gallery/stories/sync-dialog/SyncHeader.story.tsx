import type { JSX } from "react";
import { SyncHeader } from "src/gui/sync-dialog/SyncHeader";

export function Plain(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncHeader />
    </div>
  );
}
