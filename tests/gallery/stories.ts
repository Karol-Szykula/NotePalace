import type { ComponentType } from "react";
import {
  Read as BasicRead,
  ReadWithError as BasicReadWithError,
  ReadWithImage as BasicReadWithImage,
  ReadWithList as BasicReadWithList,
} from "./stories/note-form/BasicNoteForm.story";
import {
  Read as ClozeRead,
  ReadWithError as ClozeReadWithError,
  ReadWithImage as ClozeReadWithImage,
} from "./stories/note-form/ClozeNoteForm.story";
import {
  Applying as SyncDialogApplying,
  Controls as SyncDialogControls,
  Done as SyncDialogDone,
  Empty as SyncDialogEmpty,
  Failed as SyncFailed,
  Flow as SyncDialogFlow,
  Mapping as SyncDialogMapping,
  Rows as SyncDialogRows,
  Scanning as SyncScanning,
  Stopped as SyncDialogStopped,
} from "./stories/sync-dialog/SyncDialog.story";
import { Plain as SyncFooterPlain } from "./stories/sync-dialog/SyncFooter.story";
import { Plain as SyncHeaderPlain } from "./stories/sync-dialog/SyncHeader.story";
import { Full as SyncSummaryFull } from "./stories/sync-dialog/SyncSummary.story";
import { Choices as SyncConflictChoiceChoices } from "./stories/sync-dialog/SyncConflictChoice.story";
import { Rows as SyncNoteRowRows } from "./stories/sync-dialog/SyncNoteRow.story";
import { Rows as SyncReferenceRowRows } from "./stories/sync-dialog/SyncReferenceRow.story";
import { Sections as SyncSectionSections } from "./stories/sync-dialog/SyncSection.story";

export const stories: Record<string, ComponentType> = {
  "note-form/BasicNoteForm/Read": BasicRead,
  "note-form/BasicNoteForm/ReadWithError": BasicReadWithError,
  "note-form/BasicNoteForm/ReadWithImage": BasicReadWithImage,
  "note-form/BasicNoteForm/ReadWithList": BasicReadWithList,
  "note-form/ClozeNoteForm/Read": ClozeRead,
  "note-form/ClozeNoteForm/ReadWithError": ClozeReadWithError,
  "note-form/ClozeNoteForm/ReadWithImage": ClozeReadWithImage,
  "sync-dialog/SyncDialog/Applying": SyncDialogApplying,
  "sync-dialog/SyncDialog/Done": SyncDialogDone,
  "sync-dialog/SyncDialog/Empty": SyncDialogEmpty,
  "sync-dialog/SyncDialog/Failed": SyncFailed,
  "sync-dialog/SyncDialog/Scanning": SyncScanning,
  "sync-dialog/SyncDialog/Controls": SyncDialogControls,
  "sync-dialog/SyncDialog/Flow": SyncDialogFlow,
  "sync-dialog/SyncDialog/Mapping": SyncDialogMapping,
  "sync-dialog/SyncDialog/Rows": SyncDialogRows,
  "sync-dialog/SyncDialog/Stopped": SyncDialogStopped,
  "sync-dialog/Footer": SyncFooterPlain,
  "sync-dialog/Header": SyncHeaderPlain,
  "sync-dialog/ConflictChoice": SyncConflictChoiceChoices,
  "sync-dialog/NoteRow": SyncNoteRowRows,
  "sync-dialog/ReferenceRow": SyncReferenceRowRows,
  "sync-dialog/Section": SyncSectionSections,
  "sync-dialog/Summary": SyncSummaryFull,
};

export const storyIds: string[] = Object.keys(stories).sort();

type StoryFrame = "dialog" | "page";

const frames: Record<string, StoryFrame> = {
  "sync-dialog/Footer": "dialog",
  "sync-dialog/Header": "dialog",
  "sync-dialog/ConflictChoice": "dialog",
  "sync-dialog/SyncDialog/Applying": "dialog",
  "sync-dialog/SyncDialog/Done": "dialog",
  "sync-dialog/SyncDialog/Empty": "dialog",
  "sync-dialog/NoteRow": "dialog",
  "sync-dialog/ReferenceRow": "dialog",
  "sync-dialog/Section": "dialog",
  "sync-dialog/Summary": "dialog",
  "sync-dialog/SyncDialog/Failed": "dialog",
  "sync-dialog/SyncDialog/Scanning": "dialog",
  "sync-dialog/SyncDialog/Controls": "dialog",
  "sync-dialog/SyncDialog/Flow": "dialog",
  "sync-dialog/SyncDialog/Mapping": "dialog",
  "sync-dialog/SyncDialog/Rows": "dialog",
  "sync-dialog/SyncDialog/Stopped": "dialog",
};

export function frameFor(storyId: string): StoryFrame {
  return frames[storyId] ?? "page";
}
