import { plural, t } from "src/i18n";
import type { SyncApplyResult } from "./apply";

export function syncResultText(result: SyncApplyResult, total: number): string {
  if (result.isStopped) {
    return t("syncDialog.stopped", {
      applied: result.appliedCount,
      total,
    });
  }
  if (total === 0) {
    return t("syncDialog.noChanges");
  }
  return plural("syncDialog.finished", result.appliedCount);
}
