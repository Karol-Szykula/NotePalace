import { useState } from "react";
import type { JSX } from "react";
import {
  type ConflictChoice,
  SyncConflictChoice,
} from "src/gui/sync-dialog/components/SyncConflictChoice";
import { syncDialogClasses } from "src/gui/sync-dialog/classes";
import { SyncNoteRow } from "src/gui/sync-dialog/components/SyncNoteRow";
import { SyncSection } from "src/gui/sync-dialog/components/SyncSection";

const conflictChip = {
  kind: "conflict" as const,
  label: "conflict",
  tooltip: "Both sides changed since the last sync",
};

function SampleChoice({
  startsWith,
}: {
  readonly startsWith?: ConflictChoice;
}): JSX.Element {
  const [value, setValue] = useState(startsWith);
  return <SyncConflictChoice onChange={setValue} value={value} />;
}

export function Choices(): JSX.Element {
  return (
    <div className="gallery__surface">
      <div className={syncDialogClasses.body}>
        <SyncSection count={3} isOpenByDefault title="Conflicts">
          <SyncNoteRow
            action={<SampleChoice />}
            chip={conflictChip}
            title="The capital of France"
          />
          <SyncNoteRow
            action={<SampleChoice startsWith="push" />}
            chip={conflictChip}
            title="Photosynthesis"
          />
          <SyncNoteRow
            action={<SampleChoice startsWith="pull" />}
            chip={conflictChip}
            title="Mitochondria"
          />
        </SyncSection>
      </div>
    </div>
  );
}
