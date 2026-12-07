export type SyncApplyStepKind =
  "delete" | "enroll" | "export" | "forget" | "import" | "pull" | "push";

export interface SyncApplyProgress {
  readonly applied: number;
  readonly current: string;
  readonly kind: SyncApplyStepKind;
  readonly total: number;
}

export interface SyncApplyControl {
  readonly onProgress?: ((progress: SyncApplyProgress) => void) | undefined;
  readonly signal?: AbortSignal | undefined;
}

export function isStopRequested(
  control: SyncApplyControl | undefined,
): boolean {
  return control?.signal?.aborted === true;
}
