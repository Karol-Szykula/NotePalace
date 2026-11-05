import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync/SyncDialog";

export function Shell(): JSX.Element {
  return (
    <div className="gallery__surface gallery__dialog-window">
      <SyncDialog onClose={() => undefined} />
    </div>
  );
}
