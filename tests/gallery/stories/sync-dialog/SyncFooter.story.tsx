import type { JSX } from "react";
import { SyncFooter } from "src/gui/sync-dialog/components/SyncFooter";

export function Plain(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncFooter onClose={() => undefined} />
    </div>
  );
}
