import { useState } from "react";
import type { JSX, ReactNode } from "react";
import type { StatusChipProps } from "@shared/components/StatusChip";
import {
  type ConflictChoice,
  SyncConflictChoice,
} from "src/gui/sync/SyncConflictChoice";
import type { SyncCategoryId } from "src/gui/sync/SyncDialogBody";
import { SyncNoteRow } from "src/gui/sync/SyncNoteRow";
import { SyncReferenceRow } from "src/gui/sync/SyncReferenceRow";
import { SyncSection } from "src/gui/sync/SyncSection";
import type { SyncReport } from "src/services/commands/sync/report";

const longPath =
  "Projects/Research/Neuroscience/Lecture-notes-2019/fMRI-analysis-and-statistics/Connectivity-matrix-estimates-and-group-comparisons.md";

function chip(label: string, tooltip: string): StatusChipProps {
  return { kind: "create", label, tooltip };
}

const conflictChip: StatusChipProps = {
  kind: "conflict",
  label: "conflict",
  tooltip: "Both sides changed since the last sync",
};

function Choice({
  startsWith,
}: {
  readonly startsWith?: ConflictChoice;
}): JSX.Element {
  const [value, setValue] = useState(startsWith);
  return <SyncConflictChoice onChange={setValue} value={value} />;
}

export const bodyReport: SyncReport = {
  decks: [
    {
      awaitingImport: 1,
      conflicts: 2,
      created: 1,
      deckName: "Languages::French",
      missing: 1,
      pushed: 1,
      skippedImport: 1,
      skippedUnmapped: 2,
      upToDate: 1,
    },
  ],
  deleted: 1,
  duplicated: 1,
  duplicates: [{ noteId: 42, occurrences: 2, paths: ["a.md", "b.md"] }],
  enrolled: 1,
  invalid: 1,
  invalidFiles: [{ blocks: 2, path: "Archive/Old notes.md" }],
  outsideRoot: 1,
  purgedRecords: 0,
};

export const bodyRows: Partial<Record<SyncCategoryId, ReactNode>> = {
  conflicts: (
    <>
      <SyncNoteRow
        action={<Choice startsWith="push" />}
        chip={conflictChip}
        details={{ rationale: "Both sides changed since the last sync." }}
        title="The capital of France"
      />
      <SyncNoteRow
        action={<Choice />}
        chip={conflictChip}
        details={{
          entries: [
            { label: "Anki changed", value: "2 days ago" },
            { label: "Vault changed", value: "yesterday" },
          ],
          rationale: "Both sides changed since the last sync.",
        }}
        title="Mitochondria"
      />
    </>
  ),
  invalidFiles: (
    <SyncReferenceRow
      label="Archive/Old notes.md"
      references={["2 note-form blocks"]}
    />
  ),
  duplicateIds: (
    <SyncReferenceRow
      label="Note 42"
      references={["Languages/French/Verbs.md", longPath, "Archive/Verbs.md"]}
    />
  ),
  outsideRoot: (
    <SyncReferenceRow label="Temp/Scratch.md" references={["Note 77"]} />
  ),
  deletions: (
    <SyncNoteRow
      chip={{
        kind: "missing",
        label: "deleted",
        tooltip: "The file is deleted in the vault",
      }}
      details={{ rationale: "The note was deleted in Anki." }}
      title="Old vocabulary"
    />
  ),
  needsMapping: (
    <>
      <SyncSection count={1} isOpenByDefault title="Basic (and reversed card)">
        <SyncNoteRow
          chip={{
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          }}
          details={{ rationale: "No field pack is mapped to this model." }}
          title="Photosynthesis"
        />
      </SyncSection>
      <SyncSection count={1} isOpenByDefault title="Cloze">
        <SyncNoteRow
          chip={{
            kind: "skip",
            label: "no pack",
            tooltip: "No field pack is mapped to this model",
          }}
          details={{ rationale: "No field pack is mapped to this model." }}
          title="The capital of {{c1::France}} is {{c2::Paris}}."
        />
      </SyncSection>
    </>
  ),
  missingMedia: (
    <SyncNoteRow
      chip={{
        kind: "missing",
        label: "missing",
        tooltip: "Files the note points at are not present",
      }}
      details={{
        entries: [
          { label: "Missing in Anki", value: "diagram.png" },
          { label: "Missing in the vault", value: "pronunciation.mp3" },
        ],
        rationale: "Media linked from this note is not on both sides.",
      }}
      title="The water cycle"
    />
  ),
  skipped: (
    <SyncNoteRow
      chip={{
        kind: "skip",
        label: "skipped",
        tooltip: "Skipped by the import setting",
      }}
      details={{
        rationale:
          "Skipped by the import setting: only new notes are imported.",
      }}
      title="Regular verbs"
    />
  ),
  newInVault: (
    <SyncNoteRow
      chip={chip("new", "The note has no Anki card yet")}
      details={{ rationale: "The note exists in the vault only." }}
      isExpandedByDefault
      title="What is 2 + 2?"
    />
  ),
  newInAnki: (
    <SyncNoteRow
      chip={chip("new", "The note has no block in the vault yet")}
      details={{
        back: "Paris",
        model: "Basic",
        rationale: "The note exists in Anki only.",
        tags: "geography",
      }}
      title="The capital of France"
    />
  ),
  updatesPushed: (
    <SyncNoteRow
      chip={{
        kind: "overwrite",
        label: "updated",
        tooltip: "The note changed since the last sync",
      }}
      details={{
        entries: [{ label: "Changed", value: "front, tags" }],
        rationale: "The note changed in the vault since the last sync.",
      }}
      title="Photosynthesis"
    />
  ),
  enrolled: (
    <SyncNoteRow
      chip={{
        kind: "quiet",
        label: "enrolled",
        tooltip: "The note joins the ledger without a write",
      }}
      details={{ rationale: "The note joins the ledger without a write." }}
      title="Mitosis"
    />
  ),
  upToDate: (
    <SyncNoteRow
      chip={{
        kind: "quiet",
        label: "up to date",
        tooltip: "Both sides hold the same note",
      }}
      title="Osmosis"
    />
  ),
};
