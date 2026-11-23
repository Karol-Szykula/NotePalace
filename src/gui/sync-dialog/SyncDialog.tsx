import type { JSX } from "react";
import type { ConflictChoice } from "src/entities/conflict-choice";
import { t, type MessageKey } from "src/i18n";
import type { SyncApplied } from "src/services/commands/sync/apply";
import type { SyncReport } from "src/services/commands/sync/report";
import { syncDialogClasses } from "./classes";
import type { SyncRows } from "./components/SyncBody";
import type { DeletionConfirmation } from "./components/SyncDeletionConfirmation";
import { SyncFooter } from "./components/SyncFooter";
import { SyncHeader } from "./components/SyncHeader";
import { SyncMappingFooter } from "./components/SyncMappingFooter";
import {
  SyncMappingList,
  type SyncMappingModel,
} from "./components/SyncMappingList";
import type { FieldMapping } from "src/entities/field-mapping";
import type { SyncSummaryCounts } from "./components/SyncSummary";
import { SyncReviewFooter } from "./components/SyncReviewFooter";
import { SyncApplying } from "./phases/SyncApplying";
import { SyncEmpty } from "./phases/SyncEmpty";
import { SyncFailed } from "./phases/SyncFailed";
import { SyncResult } from "./phases/SyncResult";
import { SyncReview } from "./phases/SyncReview";
import { SyncScanning } from "./phases/SyncScanning";

export type SyncDialogPhase =
  | {
      readonly applied: number;
      readonly current?: string | undefined;
      readonly isCloseRequested?: boolean | undefined;
      readonly isStopping?: boolean | undefined;
      readonly kind: "applying";
      readonly onCancelClose?: (() => void) | undefined;
      readonly onConfirmClose?: (() => void) | undefined;
      readonly onStop?: (() => void) | undefined;
      readonly total: number;
    }
  | {
      readonly applied: number;
      readonly data?: SyncApplied | undefined;
      readonly kind: "done";
    }
  | {
      readonly kind: "failed";
      readonly onRetry: () => void;
      readonly reason: string;
      readonly titleKey?: MessageKey | undefined;
    }
  | {
      readonly deletionConfirmations?:
        readonly DeletionConfirmation[] | undefined;
      readonly isApplyDisabled?: boolean | undefined;
      readonly kind: "review";
      readonly missingDecisions?: number | undefined;
      readonly onApply?: (() => void) | undefined;
      readonly onConflictChoice?:
        ((noteId: number, choice: ConflictChoice) => void) | undefined;
      readonly onMapFields?: (() => void) | undefined;
      readonly report: SyncReport;
      readonly rows?: SyncRows | undefined;
    }
  | { readonly kind: "scanning"; readonly scanned: number }
  | {
      readonly applied: number;
      readonly data?: SyncApplied | undefined;
      readonly kind: "stopped";
      readonly total: number;
    };

export type SyncDialogView =
  | { readonly kind: "run" }
  | {
      readonly isDirty: boolean;
      readonly isSaving: boolean;
      readonly kind: "mapping";
      readonly mappings: Record<string, FieldMapping>;
      readonly models: readonly SyncMappingModel[];
      readonly onCancel: () => void;
      readonly onDismissSaveFailure: () => void;
      readonly onMappingsChange: (
        mappings: Record<string, FieldMapping>,
      ) => void;
      readonly onSave: () => void;
      readonly saveFailure: string | null;
    };

export interface SyncDialogProps {
  readonly onClose: () => void;
  readonly phase?: SyncDialogPhase | undefined;
  readonly summary?: SyncSummaryCounts | undefined;
  readonly view?: SyncDialogView | undefined;
}

function phaseContent(
  phase: SyncDialogPhase | undefined,
  summary: SyncSummaryCounts | undefined,
): JSX.Element {
  switch (phase?.kind) {
    case "applying":
      return (
        <SyncApplying
          applied={phase.applied}
          current={phase.current}
          isCloseRequested={phase.isCloseRequested}
          isStopping={phase.isStopping}
          onCancelClose={phase.onCancelClose}
          onConfirmClose={phase.onConfirmClose}
          onStop={phase.onStop}
          total={phase.total}
        />
      );
    case "done":
      return (
        <SyncResult applied={phase.applied} data={phase.data} outcome="done" />
      );
    case "failed":
      return (
        <SyncFailed
          onRetry={phase.onRetry}
          reason={phase.reason}
          titleKey={phase.titleKey}
        />
      );
    case "scanning":
      return <SyncScanning scanned={phase.scanned} />;
    case "review":
      return (
        <SyncReview
          deletionConfirmations={phase.deletionConfirmations}
          onConflictChoice={phase.onConflictChoice}
          onMapFields={phase.onMapFields}
          report={phase.report}
          rows={phase.rows}
          summary={summary}
        />
      );
    case "stopped":
      return (
        <SyncResult
          applied={phase.applied}
          data={phase.data}
          outcome="stopped"
          total={phase.total}
        />
      );
    case undefined:
      return <SyncEmpty summary={summary} />;
  }
}

interface Screen {
  readonly content: JSX.Element;
  readonly footer: JSX.Element;
  readonly title: string;
}

function screenFor(
  view: SyncDialogView | undefined,
  phase: SyncDialogPhase | undefined,
  summary: SyncSummaryCounts | undefined,
  onClose: () => void,
): Screen {
  if (view?.kind === "mapping") {
    return {
      content: (
        <SyncMappingList
          mappings={view.mappings}
          models={view.models}
          onMappingsChange={view.onMappingsChange}
        />
      ),
      footer: (
        <SyncMappingFooter
          isDirty={view.isDirty}
          isSaving={view.isSaving}
          onCancel={view.onCancel}
          onDismissSaveFailure={view.onDismissSaveFailure}
          onSave={view.onSave}
          saveFailure={view.saveFailure}
        />
      ),
      title: t("syncDialog.mapFields"),
    };
  }

  const isReviewWithApply =
    phase?.kind === "review" && phase.onApply !== undefined;
  return {
    content: phaseContent(phase, summary),
    footer: isReviewWithApply ? (
      <SyncReviewFooter
        isApplyDisabled={phase.isApplyDisabled ?? false}
        missingDecisions={phase.missingDecisions ?? 0}
        onApply={phase.onApply}
        onClose={onClose}
      />
    ) : (
      <SyncFooter onClose={onClose} />
    ),
    title: t("syncDialog.title"),
  };
}

export function SyncDialog({
  onClose,
  phase,
  summary,
  view,
}: SyncDialogProps): JSX.Element {
  const screen = screenFor(view, phase, summary, onClose);

  return (
    <div className={syncDialogClasses.dialog}>
      <SyncHeader title={screen.title} />
      {screen.content}
      {screen.footer}
    </div>
  );
}
