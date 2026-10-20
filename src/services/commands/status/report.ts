import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import {
  NOTE_LIFECYCLE_STATUSES,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";

export interface StatusReport {
  counts: Record<NoteLifecycleStatus, number>;
  decks: string[];
}

function emptyCounts(): Record<NoteLifecycleStatus, number> {
  const counts = {} as Record<NoteLifecycleStatus, number>;
  for (const status of NOTE_LIFECYCLE_STATUSES) {
    counts[status] = 0;
  }
  return counts;
}

export function buildStatusReport(settings: ISettings): StatusReport {
  const counts = emptyCounts();
  for (const record of Object.values(settings.noteLifecycle)) {
    if (!(record.status in counts)) {
      continue;
    }
    counts[record.status] += 1;
  }
  return {
    counts,
    decks: Object.keys(settings.deckImportSnapshots).sort((first, second) =>
      first.localeCompare(second),
    ),
  };
}

function trackedNotes(report: StatusReport): number {
  return Object.values(report.counts).reduce(
    (total, count) => total + count,
    0,
  );
}

function decksText(decks: string[]): string {
  return decks.length === 0
    ? t("cli.status.noDecks")
    : t("cli.status.trackedDecks", { decks: decks.join(", ") });
}

export function formatStatusReport(report: StatusReport): string {
  return [
    t("cli.status.trackedNotes", { count: trackedNotes(report) }),
    decksText(report.decks),
    ...NOTE_LIFECYCLE_STATUSES.map((status) =>
      t("cli.status.count", { count: report.counts[status], status }),
    ),
  ].join("\n");
}
