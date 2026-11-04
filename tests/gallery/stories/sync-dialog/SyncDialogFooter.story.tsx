import type { JSX } from "react";
import { SyncDialogFooter } from "src/gui/sync/SyncDialogFooter";

export function Plain(): JSX.Element {
  return (
    <div className="notepalace-sync-dialog gallery__dialog-frame">
      <div className="notepalace-sync-dialog__body" />
      <SyncDialogFooter onClose={() => undefined} />
    </div>
  );
}
