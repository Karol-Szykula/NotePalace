import type { ComponentType } from "react";
import {
  Read as BasicRead,
  ReadWithError as BasicReadWithError,
  ReadWithImage as BasicReadWithImage,
  ReadWithList as BasicReadWithList,
  WithEditorHost as BasicWithEditorHost,
} from "./stories/note-form/BasicNoteForm.story";
import {
  Read as ClozeRead,
  ReadWithError as ClozeReadWithError,
  ReadWithImage as ClozeReadWithImage,
} from "./stories/note-form/ClozeNoteForm.story";
import {
  Applying as SyncDialogApplying,
  Empty as SyncDialogEmpty,
  Flow as SyncDialogFlow,
  Mapping as SyncDialogMapping,
  Scanning as SyncScanning,
} from "./stories/sync-dialog/SyncDialog.story";
import { Full as SyncSummaryFull } from "./stories/sync-dialog/SyncSummary.story";
import { Choices as SyncConflictChoiceChoices } from "./stories/sync-dialog/SyncConflictChoice.story";
import { Rows as SyncNoteRowRows } from "./stories/sync-dialog/SyncNoteRow.story";
import { Rows as SyncReferenceRowRows } from "./stories/sync-dialog/SyncReferenceRow.story";
import {
  Sections as SyncSectionSections,
  SectionsWithAction as SyncSectionSectionsWithAction,
} from "./stories/sync-dialog/SyncSection.story";
import {
  RealCollection as SyncDialogRealCollection,
  RealMappings as SyncDialogRealMappings,
} from "./stories/sync-dialog/RealCollection.story";
import {
  RealDone as SyncDialogRealDone,
  RealFailed as SyncDialogRealFailed,
  RealPlan as SyncDialogRealPlan,
  RealStopped as SyncDialogRealStopped,
} from "./stories/sync-dialog/RealSync.story";
import { ExportReview as SyncDialogExportReview } from "./stories/sync-dialog/ExportReview.story";
import {
  prepareDone,
  prepareFailure,
  prepareReview,
  prepareStopped,
} from "./fixtures/real-sync";
import { prepareCollection } from "./fixtures/real-collection";

export interface GalleryStoryProps {
  readonly storyId: string;
}

export interface GalleryStory {
  readonly prepare?: (storyId: string) => Promise<void>;
  readonly render: ComponentType<GalleryStoryProps>;
  readonly title: string;
}

export const stories: Record<string, GalleryStory> = {
  "note-form/BasicNoteForm/Read": {
    render: BasicRead,
    title: "Basic note — read view",
  },
  "note-form/BasicNoteForm/ReadWithError": {
    render: BasicReadWithError,
    title: "Basic note — unreadable markdown shows the render error",
  },
  "note-form/BasicNoteForm/ReadWithImage": {
    render: BasicReadWithImage,
    title: "Basic note — read view with an image",
  },
  "note-form/BasicNoteForm/ReadWithList": {
    render: BasicReadWithList,
    title: "Basic note — read view with a list",
  },
  "note-form/BasicNoteForm/WithEditorHost": {
    render: BasicWithEditorHost,
    title: "Basic note — editor host",
  },
  "note-form/ClozeNoteForm/Read": {
    render: ClozeRead,
    title: "Cloze note — read view",
  },
  "note-form/ClozeNoteForm/ReadWithError": {
    render: ClozeReadWithError,
    title: "Cloze note — unreadable markdown shows the render error",
  },
  "note-form/ClozeNoteForm/ReadWithImage": {
    render: ClozeReadWithImage,
    title: "Cloze note — read view with an image",
  },
  "sync-dialog/SyncDialog/Applying": {
    render: SyncDialogApplying,
    title: "Applying — writes in flight",
  },
  "sync-dialog/SyncDialog/Empty": {
    render: SyncDialogEmpty,
    title: "Empty — nothing scanned yet",
  },
  "sync-dialog/SyncDialog/Flow": {
    prepare: prepareReview,
    render: SyncDialogFlow,
    title: "Flow — Map fields takeover",
  },
  "sync-dialog/SyncDialog/Mapping": {
    prepare: prepareReview,
    render: SyncDialogMapping,
    title: "Mapping — every model needs fields",
  },
  "sync-dialog/SyncDialog/RealCollection": {
    prepare: prepareCollection,
    render: SyncDialogRealCollection,
    title: "Review — from the captured collection",
  },
  "sync-dialog/SyncDialog/RealDone": {
    prepare: prepareDone,
    render: SyncDialogRealDone,
    title: "Done — applied from the real plan",
  },
  "sync-dialog/SyncDialog/RealFailed": {
    prepare: prepareFailure,
    render: SyncDialogRealFailed,
    title: "Failed — Anki does not answer",
  },
  "sync-dialog/SyncDialog/RealMappings": {
    prepare: prepareCollection,
    render: SyncDialogRealMappings,
    title: "Mapping — the captured models",
  },
  "sync-dialog/SyncDialog/Export": {
    render: SyncDialogExportReview,
    title: "Review — an export to Anki",
  },
  "sync-dialog/SyncDialog/RealPlan": {
    prepare: prepareReview,
    render: SyncDialogRealPlan,
    title: "Review — from the real planner",
  },
  "sync-dialog/SyncDialog/RealStopped": {
    prepare: prepareStopped,
    render: SyncDialogRealStopped,
    title: "Stopped — stopped during the real apply",
  },
  "sync-dialog/SyncDialog/Scanning": {
    render: SyncScanning,
    title: "Scanning — 128 notes behind",
  },
  "sync-dialog/ConflictChoice": {
    render: SyncConflictChoiceChoices,
    title: "Conflict choice — Push, Pull or Skip",
  },
  "sync-dialog/NoteRow": {
    render: SyncNoteRowRows,
    title: "Note row — title, deck and action",
  },
  "sync-dialog/ReferenceRow": {
    render: SyncReferenceRowRows,
    title: "Reference row — out-of-scope twin",
  },
  "sync-dialog/Section": {
    render: SyncSectionSections,
    title: "Section — heading with a count",
  },
  "sync-dialog/SectionAction": {
    render: SyncSectionSectionsWithAction,
    title: "Section — action in the heading",
  },
  "sync-dialog/Summary": {
    prepare: prepareReview,
    render: SyncSummaryFull,
    title: "Summary — grouped totals",
  },
};

type StoryFrame = "dialog" | "page";

const frames: Record<string, StoryFrame> = {
  "sync-dialog/ConflictChoice": "dialog",
  "sync-dialog/NoteRow": "dialog",
  "sync-dialog/ReferenceRow": "dialog",
  "sync-dialog/Section": "dialog",
  "sync-dialog/SectionAction": "dialog",
  "sync-dialog/Summary": "dialog",
  "sync-dialog/SyncDialog/Applying": "dialog",
  "sync-dialog/SyncDialog/Empty": "dialog",
  "sync-dialog/SyncDialog/Flow": "dialog",
  "sync-dialog/SyncDialog/Mapping": "dialog",
  "sync-dialog/SyncDialog/RealCollection": "dialog",
  "sync-dialog/SyncDialog/RealDone": "dialog",
  "sync-dialog/SyncDialog/RealFailed": "dialog",
  "sync-dialog/SyncDialog/RealMappings": "dialog",
  "sync-dialog/SyncDialog/RealPlan": "dialog",
  "sync-dialog/SyncDialog/RealStopped": "dialog",
  "sync-dialog/SyncDialog/Scanning": "dialog",
};

export function frameFor(storyId: string): StoryFrame {
  return frames[storyId] ?? "page";
}

export interface StoryGroup {
  readonly entries: ReadonlyArray<{
    readonly id: string;
    readonly story: GalleryStory;
  }>;
  readonly label: string;
}

const groupDefinitions = [
  { label: "Note form", prefix: "note-form/" },
  { label: "Sync dialog", prefix: "sync-dialog/SyncDialog/" },
  { label: "Sync dialog parts", prefix: "sync-dialog/" },
] as const;

export function storyGroups(): StoryGroup[] {
  const entries = Object.entries(stories)
    .map(([id, story]) => ({ id, story }))
    .sort((left, right) => left.id.localeCompare(right.id));
  const covered = new Set<string>();
  const groups: StoryGroup[] = [];
  for (const definition of groupDefinitions) {
    const groupEntries = entries.filter(
      ({ id }) => id.startsWith(definition.prefix) && !covered.has(id),
    );
    for (const entry of groupEntries) {
      covered.add(entry.id);
    }
    if (groupEntries.length > 0) {
      groups.push({ entries: groupEntries, label: definition.label });
    }
  }
  const rest = entries.filter(({ id }) => !covered.has(id));
  if (rest.length > 0) {
    groups.push({ entries: rest, label: "Other" });
  }
  return groups;
}
