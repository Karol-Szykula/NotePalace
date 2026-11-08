import type { JSX } from "react";
import { SyncConflictChoice } from "src/gui/sync-dialog/components/SyncConflictChoice";
import { SyncNoteRow } from "src/gui/sync-dialog/components/SyncNoteRow";
import { syncDialogClasses } from "src/gui/sync-dialog/classes";
import { SyncSection } from "src/gui/sync-dialog/components/SyncSection";

export function Rows(): JSX.Element {
  return (
    <div className="gallery__surface">
      <div className={syncDialogClasses.body}>
        <SyncSection count={4} isOpenByDefault title="New in vault">
          <SyncNoteRow
            chip={{
              kind: "create",
              label: "new",
              tooltip: "The note has no Anki card yet",
            }}
            details={{ rationale: "The note exists in the vault only." }}
            title="What is 2 + 2?"
          />
          <SyncNoteRow
            chip={{
              kind: "overwrite",
              label: "updated",
              tooltip: "The note changed since the last sync",
            }}
            details={{
              entries: [
                { label: "Deck", value: "Languages::French" },
                { label: "Folder", value: "Languages/French" },
              ],
              rationale: "The note changed in the vault since the last sync.",
            }}
            isExpandedByDefault
            title="The capital of France"
          />
          <SyncNoteRow
            chip={{
              kind: "quiet",
              label: "up to date",
              tooltip: "Both sides hold the same note",
            }}
            title="Photosynthesis"
          />
          <SyncNoteRow
            action={<SyncConflictChoice onChange={() => undefined} />}
            chip={{
              kind: "conflict",
              label: "conflict",
              tooltip: "Both sides changed since the last sync",
            }}
            details={{ rationale: "Both sides changed since the last sync." }}
            title="Mitochondria"
          />
        </SyncSection>
      </div>
    </div>
  );
}
