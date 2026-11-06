import type { JSX } from "react";
import { SyncDialogBody } from "src/gui/sync/SyncDialogBody";
import { SyncDialogSections } from "src/gui/sync/SyncDialogSections";
import { bodyReport, bodyRows } from "../../fixtures/sync-body";

export function Full(): JSX.Element {
  return (
    <div className="gallery__surface">
      <SyncDialogSections>
        <SyncDialogBody report={bodyReport} rows={bodyRows} />
      </SyncDialogSections>
    </div>
  );
}
