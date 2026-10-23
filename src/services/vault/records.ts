import type { Vault } from "obsidian";
import { t } from "src/i18n";
import type { ISettings } from "src/conf/settings";
import {
  collectVaultNoteIndexes,
  findVaultNoteBlock,
  type VaultNoteIndexes,
} from "src/services/vault/vault";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export interface PurgeLedgerReport {
  forgotten: number;
  kept: number;
  outOfScope: number;
  unreadable: number;
}

type RecordVerdict = "forgotten" | "kept" | "outOfScope" | "unreadable";

async function recordVerdict(
  vault: Vault,
  indexes: VaultNoteIndexes,
  noteId: number,
  yaml: YamlEngine,
): Promise<RecordVerdict> {
  const path = indexes.tracked.get(noteId);
  if (path === undefined) {
    return indexes.ignored.has(noteId) ? "outOfScope" : "forgotten";
  }
  const block = await findVaultNoteBlock(vault, indexes.tracked, noteId, yaml);
  return block === null ? "unreadable" : "kept";
}

export async function forgetRecordsWithoutFiles(
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<PurgeLedgerReport> {
  const indexes = await collectVaultNoteIndexes(
    vault,
    settings.ignoredDirectories,
  );
  const records = settings.noteLifecycle;
  const forgotten: number[] = [];
  let kept = 0;
  let outOfScope = 0;
  let unreadable = 0;
  for (const key of Object.keys(records)) {
    const verdict = await recordVerdict(vault, indexes, Number(key), yaml);
    if (verdict === "kept") {
      kept += 1;
    } else if (verdict === "outOfScope") {
      outOfScope += 1;
    } else if (verdict === "unreadable") {
      unreadable += 1;
    } else {
      forgotten.push(Number(key));
    }
  }
  settings.noteLifecycle = Object.fromEntries(
    Object.entries(records).filter(
      ([noteId]) => !forgotten.includes(Number(noteId)),
    ),
  );
  return {
    forgotten: forgotten.length,
    kept,
    outOfScope,
    unreadable,
  };
}

export function formatPurgeLedgerReport(report: PurgeLedgerReport): string {
  const outOfScope =
    report.outOfScope > 0
      ? t("report.purgeOutOfScope", { count: report.outOfScope })
      : "";
  const unreadable =
    report.unreadable > 0
      ? t("report.purgeUnreadable", { count: report.unreadable })
      : "";
  return t("report.purgeLedger", {
    forgotten: report.forgotten,
    kept: report.kept,
    outOfScope,
    unreadable,
  });
}
