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
  Empty as SyncDialogEmpty,
  Failed as SyncDialogFailed,
  Scanning as SyncDialogScanning,
  Shell as SyncDialogShell,
} from "./stories/sync-dialog/SyncDialog.story";
import { Plain as SyncDialogFooterPlain } from "./stories/sync-dialog/SyncDialogFooter.story";
import { Plain as SyncDialogHeaderPlain } from "./stories/sync-dialog/SyncDialogHeader.story";
import { Full as SyncDialogSummaryFull } from "./stories/sync-dialog/SyncDialogSummary.story";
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
  "sync-dialog/SyncDialog/Empty": SyncDialogEmpty,
  "sync-dialog/SyncDialog/Failed": SyncDialogFailed,
  "sync-dialog/SyncDialog/Scanning": SyncDialogScanning,
  "sync-dialog/SyncDialog/Shell": SyncDialogShell,
  "sync-dialog/Footer": SyncDialogFooterPlain,
  "sync-dialog/Header": SyncDialogHeaderPlain,
  "sync-dialog/ConflictChoice": SyncConflictChoiceChoices,
  "sync-dialog/NoteRow": SyncNoteRowRows,
  "sync-dialog/ReferenceRow": SyncReferenceRowRows,
  "sync-dialog/Section": SyncSectionSections,
  "sync-dialog/Summary": SyncDialogSummaryFull,
};

export const storyIds: string[] = Object.keys(stories).sort();

type StoryFrame = "dialog" | "page";

const frames: Record<string, StoryFrame> = {
  "sync-dialog/Footer": "dialog",
  "sync-dialog/Header": "dialog",
  "sync-dialog/ConflictChoice": "dialog",
  "sync-dialog/SyncDialog/Empty": "dialog",
  "sync-dialog/NoteRow": "dialog",
  "sync-dialog/ReferenceRow": "dialog",
  "sync-dialog/Section": "dialog",
  "sync-dialog/Summary": "dialog",
  "sync-dialog/SyncDialog/Failed": "dialog",
  "sync-dialog/SyncDialog/Scanning": "dialog",
  "sync-dialog/SyncDialog/Shell": "dialog",
};

export function frameFor(storyId: string): StoryFrame {
  return frames[storyId] ?? "page";
}
