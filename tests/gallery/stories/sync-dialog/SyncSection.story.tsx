import type { JSX } from "react";
import { syncDialogClasses } from "src/gui/sync-dialog/classes";
import { SyncSection } from "src/gui/sync-dialog/components/SyncSection";

function SampleRow({ text }: { readonly text: string }): JSX.Element {
  return <p className="gallery__sample-row">{text}</p>;
}

export function Sections(): JSX.Element {
  return (
    <div className="gallery__surface">
      <div className={syncDialogClasses.body}>
        <SyncSection count={12} isOpenByDefault title="New in vault">
          <SampleRow text="What is 2 + 2?" />
          <SampleRow text="The capital of France" />
          <SyncSection
            count={3}
            isOpenByDefault
            title="Basic (and reversed card)"
          >
            <SampleRow text="What is 2 + 2?" />
          </SyncSection>
        </SyncSection>
        <SyncSection count={0} title="Skipped">
          <SampleRow text="Nothing here" />
        </SyncSection>
      </div>
    </div>
  );
}
