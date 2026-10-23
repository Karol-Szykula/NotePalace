import {
  isInScope,
  resolveCommandDecision,
  type SyncCommand,
  type SyncDecisionAct,
} from "src/services/notes/decision-table";
import type { NoteLifecycleStatus } from "src/services/notes/lifecycle";

export type DecisionSkipReason = "deletedOnOtherSide" | "newerOnOtherSide";

type SkipBuckets = Partial<Record<NoteLifecycleStatus, DecisionSkipReason>>;

interface DecisionAccountInput {
  readonly command: SyncCommand;
  readonly forcedNoteIds: readonly number[] | undefined;
  readonly id: number | undefined;
  readonly previewStatus: NoteLifecycleStatus | undefined;
  readonly skipBuckets: SkipBuckets;
  readonly status: NoteLifecycleStatus;
}

interface DecisionAccount {
  readonly act: SyncDecisionAct;
  readonly changedSincePreview: boolean;
  readonly forced: boolean;
  readonly skip: DecisionSkipReason | undefined;
}

export const IMPORT_SKIP_BUCKETS: SkipBuckets = {
  "ankiOnly.fileDeleted": "deletedOnOtherSide",
  "synced.diverged": "newerOnOtherSide",
  "synced.vaultNewer": "newerOnOtherSide",
};

export const EXPORT_SKIP_BUCKETS: SkipBuckets = {
  "synced.ankiNewer": "newerOnOtherSide",
  "synced.diverged": "newerOnOtherSide",
  orphaned: "deletedOnOtherSide",
  "vaultOnly.ankiDeleted": "deletedOnOtherSide",
};

export function accountDecision(input: DecisionAccountInput): DecisionAccount {
  const decision = resolveCommandDecision(
    input.command,
    input.status,
    input.forcedNoteIds,
    input.id,
  );
  const isActInScope = isInScope(decision.act);
  return {
    act: decision.act,
    changedSincePreview:
      input.previewStatus !== undefined && input.previewStatus !== input.status,
    forced: decision.forcedFromOutOfScope,
    skip: isActInScope ? undefined : input.skipBuckets[input.status],
  };
}
