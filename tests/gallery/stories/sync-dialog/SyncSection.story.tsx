import type { JSX } from "react";
import { Button } from "src/gui/components/Button";
import { mergeClasses } from "src/gui/classes";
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

export function SectionsWithAction(): JSX.Element {
  return (
    <div className={mergeClasses("gallery__surface", syncDialogClasses.dialog)}>
      <div
        className={mergeClasses(
          syncDialogClasses.body,
          syncDialogClasses.reviewBody,
        )}
      >
        <SyncSection
          action={
            <Button
              className={syncDialogClasses.mapFields}
              onClick={() => undefined}
            >
              Map fields
            </Button>
          }
          count={3}
          isOpenByDefault
          title="Needs mapping"
        >
          <SampleRow text="What is 2 + 2?" />
        </SyncSection>
        <SyncSection count={12} isOpenByDefault title="New in vault">
          <SampleRow text="The capital of France" />
        </SyncSection>
      </div>
    </div>
  );
}
