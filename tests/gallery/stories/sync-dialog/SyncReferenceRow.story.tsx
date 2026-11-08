import type { JSX } from "react";
import { syncDialogClasses } from "src/gui/sync-dialog/classes";
import { SyncReferenceRow } from "src/gui/sync-dialog/components/SyncReferenceRow";
import { SyncSection } from "src/gui/sync-dialog/components/SyncSection";

const longPath =
  "Projects/Research/Neuroscience/Lecture-notes-2019/fMRI-analysis-and-statistics/Connectivity-matrix-estimates-and-group-comparisons.md";

export function Rows(): JSX.Element {
  return (
    <div className="gallery__surface">
      <div className={syncDialogClasses.body}>
        <SyncSection count={1} isOpenByDefault title="Invalid files">
          <SyncReferenceRow
            label="Archive/Old notes.md"
            references={["2 note-form blocks"]}
          />
        </SyncSection>
        <SyncSection count={1} isOpenByDefault title="Duplicate note ids">
          <SyncReferenceRow
            label="Note 42"
            references={[
              "Languages/French/Verbs.md",
              longPath,
              "Archive/Verbs.md",
            ]}
          />
        </SyncSection>
        <SyncSection count={1} isOpenByDefault title="Notes outside the root">
          <SyncReferenceRow label="Temp/Scratch.md" references={["Note 77"]} />
        </SyncSection>
      </div>
    </div>
  );
}
