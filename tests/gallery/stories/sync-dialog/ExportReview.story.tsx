import type { JSX } from "react";
import { CustomMappedNote } from "src/entities/custom-mapped-note";
import { SyncDialog } from "src/gui/sync-dialog/SyncDialog";
import { summaryForReport } from "src/gui/sync-dialog/components/SyncSummary";
import { rowsForPlan } from "src/gui/sync-dialog/rows";
import type { ExportDraft } from "src/services/commands/push";
import type { SyncPlan } from "src/services/commands/sync/contract";
import {
  emptyDeckReport,
  type SyncReport,
} from "src/services/commands/sync/report";

function stage(node: JSX.Element): JSX.Element {
  return <div className="gallery__surface gallery__dialog-window">{node}</div>;
}

const exported: ExportDraft = {
  file: "manual/export/Exported-question.md",
  front: "Exported question",
  hash: "hash",
  mediaHash: "",
  note: new CustomMappedNote({
    deckName: "manual::export",
    fields: { Front: "Exported question" },
    modelName: "Basic",
    noteId: 501,
    reversed: false,
  }),
};

const report: SyncReport = {
  decks: [{ ...emptyDeckReport("manual::export"), exported: 1 }],
  deleted: 0,
  duplicated: 0,
  duplicates: [],
  enrolled: 0,
  invalid: 0,
  invalidFiles: [],
  outsideRoot: 0,
  purgedRecords: 0,
};

const plan: SyncPlan = {
  blockIdFills: [],
  blockedModels: [],
  conflicts: [],
  enrollments: [],
  exports: [exported],
  imports: [],
  noteDeletions: [],
  pushes: [],
  report,
  untrackedMedia: [],
  vaultDeletions: [],
};

export function ExportReview(): JSX.Element {
  return stage(
    <SyncDialog
      onClose={() => undefined}
      phase={{
        kind: "review",
        report,
        rows: rowsForPlan(plan),
      }}
      summary={summaryForReport(report)}
    />,
  );
}
