import { plural, t } from "src/i18n";
import { duplicatePart, invalidPart } from "src/services/commands/report";
import type {
  DuplicateNoteId,
  InvalidVaultFile,
} from "src/services/vault/vault";

export interface SyncDeckReport {
  awaitingImport: number;
  deckName: string;
  missing: number;
  pushed: number;
  skippedUnmapped: number;
  upToDate: number;
}

export interface SyncReport {
  decks: SyncDeckReport[];
  deleted: number;
  duplicated: number;
  duplicates: DuplicateNoteId[];
  enrolled: number;
  invalid: number;
  invalidFiles: InvalidVaultFile[];
  purgedRecords: number;
}

export function emptyDeckReport(deckName: string): SyncDeckReport {
  return {
    awaitingImport: 0,
    deckName,
    missing: 0,
    pushed: 0,
    skippedUnmapped: 0,
    upToDate: 0,
  };
}

interface SyncTotals {
  awaitingImport: number;
  missing: number;
  pushed: number;
  skippedUnmapped: number;
  upToDate: number;
}

function syncTotals(report: SyncReport): SyncTotals {
  const totals: SyncTotals = {
    awaitingImport: 0,
    missing: 0,
    pushed: 0,
    skippedUnmapped: 0,
    upToDate: 0,
  };
  for (const deck of report.decks) {
    totals.awaitingImport += deck.awaitingImport;
    totals.pushed += deck.pushed;
    totals.upToDate += deck.upToDate;
    totals.missing += deck.missing;
    totals.skippedUnmapped += deck.skippedUnmapped;
  }
  return totals;
}

function deckLine(deck: SyncDeckReport): string {
  return t("sync.deckLine", {
    awaitingImport: deck.awaitingImport,
    deck: deck.deckName,
    missing: deck.missing,
    pushed: deck.pushed,
    skippedUnmapped: deck.skippedUnmapped,
    upToDate: deck.upToDate,
  });
}

export function formatSyncReport(report: SyncReport): string {
  const summary = t("sync.summary", {
    ...syncTotals(report),
    deleted: report.deleted,
    enrolled: report.enrolled,
    purgedRecords: report.purgedRecords,
  });
  const duplicate = duplicatePart(report.duplicates);
  const invalid = invalidPart(report.invalidFiles);
  const lines = [summary, ...report.decks.map(deckLine)];
  for (const part of [duplicate, invalid]) {
    if (part !== undefined) {
      lines.push(part);
    }
  }
  return lines.join("\n");
}

export function formatSyncPlan(report: SyncReport, fills: number): string {
  const lines = [t("sync.planTitle"), formatSyncReport(report)];
  if (fills > 0) {
    lines.push(plural("sync.planFills", fills));
  }
  return lines.join("\n");
}
