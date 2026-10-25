import type { Vault } from "obsidian";
import { t } from "src/i18n";
import type { ISettings } from "src/conf/settings";
import {
  collectVaultScan,
  findVaultNoteBlock,
  type VaultScan,
} from "src/services/vault/vault";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

export interface PurgeLedgerReport {
  duplicated: number;
  forgotten: number;
  invalid: number;
  kept: number;
  outOfScope: number;
  unreadable: number;
}

type RecordVerdict =
  "duplicated" | "forgotten" | "invalid" | "kept" | "outOfScope" | "unreadable";

async function recordVerdict(
  vault: Vault,
  indexes: VaultScan,
  noteId: number,
  yaml: YamlEngine,
): Promise<RecordVerdict> {
  if (indexes.invalidIndex.has(noteId)) {
    return "invalid";
  }
  const entry = indexes.tracked.get(noteId);
  if (entry === undefined) {
    return indexes.ignored.has(noteId) ? "outOfScope" : "forgotten";
  }
  if (entry.occurrences > 1) {
    return "duplicated";
  }
  const block = await findVaultNoteBlock(vault, indexes.tracked, noteId, yaml);
  return block === null ? "unreadable" : "kept";
}

export async function forgetRecordsWithoutFiles(
  vault: Vault,
  settings: ISettings,
  yaml: YamlEngine = obsidianYamlEngine,
): Promise<PurgeLedgerReport> {
  const indexes = await collectVaultScan(vault, settings.ignoredDirectories);
  const records = settings.noteLifecycle;
  const forgotten: number[] = [];
  let duplicated = 0;
  let invalid = 0;
  let kept = 0;
  let outOfScope = 0;
  let unreadable = 0;
  for (const key of Object.keys(records)) {
    const verdict = await recordVerdict(vault, indexes, Number(key), yaml);
    if (verdict === "duplicated") {
      duplicated += 1;
    } else if (verdict === "invalid") {
      invalid += 1;
    } else if (verdict === "kept") {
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
    duplicated,
    forgotten: forgotten.length,
    invalid,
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
  const duplicated =
    report.duplicated > 0
      ? t("report.purgeDuplicated", { count: report.duplicated })
      : "";
  const invalid =
    report.invalid > 0
      ? t("report.purgeInvalid", { count: report.invalid })
      : "";
  const unreadable =
    report.unreadable > 0
      ? t("report.purgeUnreadable", { count: report.unreadable })
      : "";
  return t("report.purgeLedger", {
    duplicated,
    forgotten: report.forgotten,
    invalid,
    kept: report.kept,
    outOfScope,
    unreadable,
  });
}
