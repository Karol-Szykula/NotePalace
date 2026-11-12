# Sync Dialog

> Hand-written. The source of truth is the code named under each section.
> Update it when the dialog's props, phases or composition change.

## Legend

Solid lines are structure: the code imports or composes the target. They do not by themselves mean the target is reachable. Dashed lines are not wired; the label says `view only` or `planned`.

- **wired** - the plugin drives it today through `main.ts`: open, empty, Close.
- **view only** - the component and its gallery story exist, but the host does not pass the prop or handle the callback.
- **planned** - the dialog path does not exist yet; a service may already serve the CLI; the edge names its issue.

## 1. Component view

**Scope:** the parts of `src/gui/sync-dialog/`, their composition, and the calls `main.ts` makes today. Not the internals of a phase, not the sync engine's algorithm.  
**Source:** [`main.ts`](../main.ts), [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx); the gallery stories are the live preview.

```mermaid
flowchart TB
  subgraph today["wired today"]
    entry["ribbon / sync-with-anki<br/>NotePalace.openSyncDialog"]
    modal["SyncDialogModal<br/>React root"]
    dialog["SyncDialog"]
    header["SyncHeader"]
    screen["screenFor(view)"]
    phase["phaseContent(phase)"]
    footer["SyncFooter"]
    empty["SyncEmpty"]
    entry --> modal
    modal --> dialog
    dialog --> header
    dialog --> screen
    screen --> phase
    dialog --> footer
    phase --> empty
  end

  subgraph view_only["view only (#182)"]
    mapping["SyncMappingList"]
    phase_views["SyncScanning / SyncFailed<br/>SyncReview / SyncApplying / SyncResult"]
    review["review composition<br/>SyncSummary / SyncBody<br/>SyncSection / note, reference, choice rows"]
    screen -.->|"mapping"| mapping
    phase -.->|"phase set"| phase_views
    phase_views -->|"SyncReview"| review
  end

  summary["SyncSummary"]
  kit["Button / StatusChip<br/>NoteDetails / List / ListRow"]

  empty --> summary
  review --> summary
  review -->|"no sections"| empty
  footer --> kit
  review --> kit
```

The tree is composition: every solid edge is a JSX child or a function call. The only wired path today is `ribbon / sync-with-anki -> openSyncDialog -> SyncDialogModal -> SyncDialog -> screenFor -> phaseContent -> SyncEmpty`; `SyncEmpty` renders `SyncSummary`, and `SyncFooter` renders `Close`. `main.ts` passes no `phase`, `view` or `summary`, so `phaseContent` returns `SyncEmpty`; the dashed edges are the branches the host does not pass (`view only`, #182): `mapping` and the five non-empty phases. The box names those phases; only `SyncReview` opens the review composition. The sync engine is outside this view; the sequence shows the call it still owes. The gallery stories are where the unwired branches can be seen today.

| Part | Source |
| --- | --- |
| entry points | [`main.ts`](../main.ts), [`commands.ts`](../src/services/commands/sync/commands.ts) |
| modal adapter | [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts) |
| shell | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx) |
| screens | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncMappingList.tsx`](../src/gui/sync-dialog/components/SyncMappingList.tsx) |
| phases | [`phases/`](../src/gui/sync-dialog/phases) |
| review composition | [`SyncReview.tsx`](../src/gui/sync-dialog/phases/SyncReview.tsx), [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx), [`SyncNoteRow.tsx`](../src/gui/sync-dialog/components/SyncNoteRow.tsx), [`SyncReferenceRow.tsx`](../src/gui/sync-dialog/components/SyncReferenceRow.tsx), [`SyncConflictChoice.tsx`](../src/gui/sync-dialog/components/SyncConflictChoice.tsx) |
| shared kit | [`src/gui/shared/`](../src/gui/shared), [`Button.tsx`](../src/gui/components/Button.tsx) |

| Contract | Owner | Consumer |
| --- | --- | --- |
| `SyncDialogPhase`, `SyncDialogView`, `SyncSummaryCounts` | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncSummary.tsx`](../src/gui/sync-dialog/components/SyncSummary.tsx) | `SyncDialog`, `SyncDialogModal` |
| `SyncReport`, `SyncDeckReport` | [`report.ts`](../src/services/commands/sync/report.ts) | `SyncDialog`, `SyncReview`, `SyncBody` |
| `SyncRows` | [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx) | `SyncDialog`, `SyncReview`, `SyncBody` |
| `SyncMappingModel`, `FieldMapping` | [`SyncMappingList.tsx`](../src/gui/sync-dialog/components/SyncMappingList.tsx), [`field-mapping.ts`](../src/entities/field-mapping.ts) | `SyncMappingList` |
