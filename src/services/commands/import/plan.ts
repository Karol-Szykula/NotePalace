import type { Vault } from "obsidian";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { FieldMapping } from "src/entities/field-mapping";
import type { Anki } from "src/services/anki/anki";
import { withDeckNames } from "src/services/anki/read";
import type {
  ExecuteImportRequest,
  ImportExecutionReport,
} from "src/services/commands/import/contract";
import {
  accountDecision,
  IMPORT_SKIP_BUCKETS,
  type DecisionSkipReason,
} from "src/services/notes/decision-accounting";
import { isInScope } from "src/services/notes/decision-table";
import { buildYamlNoteFields } from "src/services/notes/fields";
import {
  classifyNoteLifecycle,
  classifyVaultBlock,
  transitionNoteLifecycle,
  type NoteLifecycleStatus,
} from "src/services/notes/lifecycle";
import { cachedPackResolver } from "src/services/notes/packs";
import { noteMediaFilenames } from "src/services/notes/text";
import {
  predictedImportReport,
  type PlanCounts,
} from "src/services/commands/import/report";
import { deckFolder } from "src/services/vault/paths";
import {
  duplicateNoteIds,
  findVaultNoteBlock,
  isNoteIdDuplicated,
} from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";

export interface PlannedImport {
  mapping: FieldMapping;
  media: string[];
  note: AnkiNoteInfo;
}

export interface ImportPlan {
  byFolder: Map<string, PlannedImport[]>;
  media: string[];
  report: ImportExecutionReport;
}

interface ImportDecision extends PlanCounts {
  importable: AnkiNoteInfo[];
}

interface ClassifiedImport {
  hasBlock: boolean;
  status: NoteLifecycleStatus;
}

interface WorkingNotes {
  notes: AnkiNoteInfo[];
  vanished: number;
}

function workingNotesFor(
  request: ExecuteImportRequest,
  selected: AnkiNoteInfo[],
): WorkingNotes {
  if (request.freshNotes === undefined) {
    return { notes: selected, vanished: 0 };
  }
  const freshById = new Map(
    request.freshNotes.map((note) => [note.noteId, note]),
  );
  const notes: AnkiNoteInfo[] = [];
  let vanished = 0;
  for (const note of selected) {
    const fresh = freshById.get(note.noteId);
    if (fresh === undefined) {
      vanished += 1;
    } else {
      notes.push(fresh);
    }
  }
  return { notes, vanished };
}

type MappingAvailability = (note: AnkiNoteInfo) => Promise<boolean>;

function mappingAvailability(
  vault: Vault,
  request: ExecuteImportRequest,
): MappingAvailability {
  const packFor = cachedPackResolver(vault);
  return async (note) => {
    const modelName = note.modelName ?? "Unknown";
    const mapping = request.fieldMappings[modelName];
    if (mapping === undefined) {
      return (await packFor(modelName)) !== undefined;
    }
    return buildYamlNoteFields(note, mapping) !== null;
  };
}

async function packableNotes(
  selected: AnkiNoteInfo[],
  hasMapping: MappingAvailability,
): Promise<{ packable: AnkiNoteInfo[]; skippedUnmapped: number }> {
  const packable: AnkiNoteInfo[] = [];
  let skippedUnmapped = 0;
  for (const note of selected) {
    if (await hasMapping(note)) {
      packable.push(note);
    } else {
      skippedUnmapped += 1;
    }
  }
  return { packable, skippedUnmapped };
}

async function statusForImport(
  vault: Vault,
  request: ExecuteImportRequest,
  note: AnkiNoteInfo,
  yaml: YamlEngine,
): Promise<ClassifiedImport> {
  const block = request.vaultNoteIndex
    ? await findVaultNoteBlock(vault, request.vaultNoteIndex, note.noteId, yaml)
    : null;
  const record = request.noteLifecycle[note.noteId];
  return {
    hasBlock: block !== null,
    status:
      block === null
        ? classifyNoteLifecycle({ anki: note, block: undefined, record })
        : await classifyVaultBlock(block, note, record),
  };
}

function countSkipReason(
  decision: ImportDecision,
  reason: DecisionSkipReason | undefined,
): void {
  if (reason === "deletedOnOtherSide") {
    decision.skippedLeftToSync += 1;
    return;
  }
  if (reason === "newerOnOtherSide") {
    decision.skippedNewerInVault += 1;
  }
}

async function importDecision(
  packable: AnkiNoteInfo[],
  request: ExecuteImportRequest,
  vault: Vault,
  yaml: YamlEngine,
): Promise<ImportDecision> {
  const decision: ImportDecision = {
    changedSincePreview: 0,
    created: 0,
    forced: 0,
    importable: [],
    overwritten: 0,
    skippedLeftToSync: 0,
    skippedNewerInVault: 0,
  };
  for (const note of packable) {
    if (isNoteIdDuplicated(request.vaultNoteIndex, note.noteId)) {
      continue;
    }
    const { hasBlock, status } = await statusForImport(
      vault,
      request,
      note,
      yaml,
    );
    const account = accountDecision({
      command: "import",
      forcedNoteIds: request.ankiWinsNoteIds,
      id: note.noteId,
      previewStatus: request.previewStatuses?.[note.noteId],
      skipBuckets: IMPORT_SKIP_BUCKETS,
      status,
    });
    if (account.changedSincePreview) {
      decision.changedSincePreview += 1;
    }
    if (!isInScope(account.act)) {
      countSkipReason(decision, account.skip);
      continue;
    }
    transitionNoteLifecycle(status, account.act);
    if (account.forced) {
      decision.forced += 1;
    }
    if (hasBlock) {
      decision.overwritten += 1;
    } else {
      decision.created += 1;
    }
    decision.importable.push(note);
  }
  return decision;
}

function plannedImports(
  importable: AnkiNoteInfo[],
  request: ExecuteImportRequest,
): PlannedImport[] {
  return importable.map((note) => ({
    mapping: request.fieldMappings[note.modelName ?? "Unknown"] ?? {},
    media: noteMediaFilenames(note),
    note,
  }));
}

function folderFor(request: ExecuteImportRequest, item: PlannedImport): string {
  return deckFolder(
    item.note.deckName ?? request.deckName,
    request.targetFolder,
  );
}

function plannedByFolder(
  request: ExecuteImportRequest,
  planned: PlannedImport[],
): Map<string, PlannedImport[]> {
  const byFolder = new Map<string, PlannedImport[]>();
  for (const item of planned) {
    const folder = folderFor(request, item);
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), item]);
  }
  return byFolder;
}

function mediaNames(planned: PlannedImport[]): string[] {
  return [...new Set(planned.flatMap((item) => item.media))];
}

function selectedNotes(request: ExecuteImportRequest): AnkiNoteInfo[] {
  return request.notes.filter(
    (note) => request.decisions[note.noteId] ?? false,
  );
}

async function enrichedWorkingNotes(
  anki: Anki,
  request: ExecuteImportRequest,
  selected: AnkiNoteInfo[],
): Promise<WorkingNotes> {
  const selectedForRun = workingNotesFor(request, selected);
  return {
    notes: await withDeckNames(anki, selectedForRun.notes),
    vanished: selectedForRun.vanished,
  };
}

export async function planImport(
  anki: Anki,
  vault: Vault,
  request: ExecuteImportRequest,
  yaml: YamlEngine,
): Promise<ImportPlan> {
  const selected = selectedNotes(request);
  const working = await enrichedWorkingNotes(anki, request, selected);
  const duplicates =
    request.vaultNoteIndex === undefined
      ? []
      : duplicateNoteIds(request.vaultNoteIndex);
  const duplicatedIds = new Set(duplicates.map((item) => item.noteId));
  const importable = working.notes.filter(
    (note) => !duplicatedIds.has(note.noteId),
  );
  const { packable, skippedUnmapped } = await packableNotes(
    importable,
    mappingAvailability(vault, request),
  );
  const decision = await importDecision(packable, request, vault, yaml);
  const planned = plannedImports(decision.importable, request);
  const byFolder = plannedByFolder(request, planned);
  return {
    byFolder,
    media: mediaNames(planned),
    report: predictedImportReport({
      counts: decision,
      duplicates,
      folderCount: byFolder.size,
      request,
      selectedCount: selected.length,
      skippedUnmapped,
      vanished: working.vanished,
    }),
  };
}
