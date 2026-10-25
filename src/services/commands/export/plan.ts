import type { Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { AnkiNote, AnkiNoteInfo } from "src/entities/anki-note";
import type { Anki } from "src/services/anki/anki";
import { fetchNotesByIdMap } from "src/services/anki/read";
import { syncedContentHash } from "src/services/notes/content-hash";
import {
  buildCreatedNote,
  buildPushedNote,
  mediaFileCount,
  type PushedNote,
  type SyncedBaseline,
} from "src/services/commands/push";
import {
  transitionNoteLifecycle,
  type NoteLifecycleEvent,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import { cachedPackResolver, type NotePack } from "src/services/notes/packs";
import {
  accountDecision,
  EXPORT_SKIP_BUCKETS,
  type DecisionSkipReason,
} from "src/services/notes/decision-accounting";
import { isInScope } from "src/services/notes/decision-table";
import type {
  BlockLocation,
  BlockScan,
} from "src/services/commands/export/scan";
import { indexedBlockIds } from "src/services/commands/export/scan";
import { classifyVaultBlock } from "src/services/notes/lifecycle-classify";
import {
  mediaNameAllocator,
  type MediaNameAllocator,
} from "src/services/vault/media";
import type {
  ExportReport,
  ExecuteExportRequest,
} from "src/services/commands/export/contract";

export interface IdAssignment {
  location: BlockLocation;
  noteId: number;
}

interface CreateCandidate {
  hash: string;
  location: BlockLocation;
  note: AnkiNote;
}

interface EnrollmentCandidate {
  hash: string;
  location: BlockLocation;
  noteId: number;
}

export interface ExportPlan {
  creates: CreateCandidate[];
  enrollments: EnrollmentCandidate[];
  idWrites: IdAssignment[];
  pushes: PushedNote[];
  report: ExportReport;
  synced: SyncedBaseline[];
}

interface BlockAction {
  act: NoteLifecycleEvent;
  anki: AnkiNoteInfo | undefined;
  pack: NotePack;
}

interface BlockPlanContext {
  ankiNotes: Map<number, AnkiNoteInfo>;
  duplicatedIds: Set<number>;
  invalidIds: Set<number>;
  mediaAllocator: MediaNameAllocator;
  packFor: (modelName: string) => Promise<NotePack | undefined>;
  settings: ISettings;
  vault: Vault;
}

function emptyExportReport(): ExportReport {
  return {
    changedSincePreview: 0,
    created: 0,
    duplicated: 0,
    duplicates: [],
    enrolled: 0,
    exported: [],
    forced: 0,
    invalid: 0,
    invalidFiles: [],
    mediaFiles: 0,
    skipped: 0,
    skippedConflicts: 0,
    skippedDeleted: 0,
    skippedForSync: 0,
    skippedModelMismatch: 0,
    skippedUnmapped: 0,
    skippedUnreadable: 0,
    unchanged: 0,
    updated: 0,
  };
}

function countSkip(
  report: ExportReport,
  reason: DecisionSkipReason | undefined,
): void {
  if (reason === "deletedOnOtherSide") {
    report.skippedDeleted += 1;
    return;
  }
  if (reason === "newerOnOtherSide") {
    report.skippedForSync += 1;
  }
}

async function enrollmentFor(
  location: BlockLocation,
  anki: AnkiNoteInfo,
  pack: NotePack,
): Promise<EnrollmentCandidate> {
  return {
    hash: await syncedContentHash(anki, pack.mapping, location.block),
    location,
    noteId: anki.noteId,
  };
}

function isBlockDeselected(
  location: BlockLocation,
  request: ExecuteExportRequest,
): boolean {
  const id = location.block.id;
  return id !== undefined && request.decisions?.[id] === false;
}

function previewStatusOf(
  location: BlockLocation,
  request: ExecuteExportRequest,
): NoteLifecycleStatus | undefined {
  const id = location.block.id;
  return id === undefined ? undefined : request.previewStatuses?.[id];
}

async function planBlock(
  context: BlockPlanContext,
  location: BlockLocation,
  plan: ExportPlan,
  request: ExecuteExportRequest,
): Promise<void> {
  const id = location.block.id;
  if (
    id !== undefined &&
    (context.duplicatedIds.has(id) || context.invalidIds.has(id))
  ) {
    return;
  }
  if (isBlockDeselected(location, request)) {
    plan.report.skipped += 1;
    return;
  }
  const anki = context.ankiNotes.get(id ?? -1);
  const record =
    id === undefined ? undefined : context.settings.noteLifecycle[id];
  const status = await classifyVaultBlock(location.block, anki, record);
  const account = accountDecision({
    command: "export",
    forcedNoteIds: request.forcedNoteIds,
    id,
    previewStatus: previewStatusOf(location, request),
    skipBuckets: EXPORT_SKIP_BUCKETS,
    status,
  });
  if (account.changedSincePreview) {
    plan.report.changedSincePreview += 1;
  }
  if (!isInScope(account.act)) {
    countSkip(plan.report, account.skip);
    return;
  }
  transitionNoteLifecycle(status, account.act);
  if (account.forced) {
    plan.report.forced += 1;
  }
  const pack = await context.packFor(location.block.model);
  if (pack === undefined) {
    plan.report.skippedUnmapped += 1;
    return;
  }
  await applyBlockDecision(
    context,
    location,
    { act: account.act, anki, pack },
    plan,
  );
}

async function applyBlockDecision(
  context: BlockPlanContext,
  location: BlockLocation,
  action: BlockAction,
  plan: ExportPlan,
): Promise<void> {
  const { act, anki, pack } = action;
  if (act === "ENROLL" && anki !== undefined) {
    plan.enrollments.push(await enrollmentFor(location, anki, pack));
    plan.report.enrolled += 1;
    return;
  }
  if (act === "CHECK") {
    plan.report.unchanged += 1;
    return;
  }
  if (isPushAct(act) && anki !== undefined) {
    plan.pushes.push(
      await buildPushedNote(
        context.vault,
        location,
        pack,
        anki,
        context.mediaAllocator,
      ),
    );
    return;
  }
  if (act === "EXPORT") {
    const created = await buildCreatedNote(
      context.vault,
      location,
      pack,
      context.mediaAllocator,
    );
    plan.creates.push({ location, ...created });
  }
}

function isPushAct(act: NoteLifecycleEvent): boolean {
  return act === "PUSH" || act === "FORCE_PUSH";
}

export async function planExport(
  anki: Anki,
  vault: Vault,
  settings: ISettings,
  scan: BlockScan,
  request: ExecuteExportRequest,
): Promise<ExportPlan> {
  const plan: ExportPlan = {
    creates: [],
    enrollments: [],
    idWrites: [],
    pushes: [],
    report: emptyExportReport(),
    synced: [],
  };
  plan.report.duplicates = scan.duplicates;
  plan.report.duplicated = scan.duplicates.length;
  plan.report.invalidFiles = scan.invalidFiles;
  plan.report.invalid = scan.invalidFiles.length;
  const context: BlockPlanContext = {
    ankiNotes: await fetchNotesByIdMap(anki, indexedBlockIds(scan.locations)),
    duplicatedIds: new Set(scan.duplicates.map((item) => item.noteId)),
    invalidIds: scan.invalidIds,
    mediaAllocator: mediaNameAllocator(),
    packFor: cachedPackResolver(vault),
    settings,
    vault,
  };
  for (const [index, location] of scan.locations.entries()) {
    await planBlock(context, location, plan, request);
    request.onProgress?.(index + 1, scan.locations.length);
  }
  plan.report.created = plan.creates.length;
  plan.report.mediaFiles = mediaFileCount(plannedNotes(plan));
  plan.report.skippedUnreadable = scan.unreadable;
  plan.report.updated = plan.pushes.length;
  return plan;
}

export function plannedNotes(plan: ExportPlan): AnkiNote[] {
  return [
    ...plan.creates.map((candidate) => candidate.note),
    ...plan.pushes.map((candidate) => candidate.note),
  ];
}
