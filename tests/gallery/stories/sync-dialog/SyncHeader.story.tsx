import type { JSX } from "react";
import { SyncHeader } from "src/gui/sync-dialog/components/SyncHeader";

export function Plain(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncHeader title="Sync with Anki" />
    </div>
  );
}
