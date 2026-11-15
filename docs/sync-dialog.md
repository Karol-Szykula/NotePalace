# Sync Dialog

> Hand-written. The source of truth is the code named under each section.
> Update it when the dialog's props, phases or composition change.

## Legend

Solid lines are structure: the code imports or composes the target. They do not by themselves mean the target is reachable. Dashed lines are not wired; the label says `view only` or `planned`.

- **wired** - the plugin drives it today through `main.ts`: open, scanning, review or empty, Close.
- **view only** - the component and its gallery story exist, but the host does not pass the prop or handle the callback.
- **planned** - the dialog path does not exist yet; a service may already serve the CLI; the edge names its issue.

## 1. Component view

**Scope:** the parts of `src/gui/sync-dialog/`, their composition, and the calls `main.ts` makes today. Not the internals of a phase, not the sync engine's algorithm.  
**Source:** [`main.ts`](../main.ts), [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx); the gallery stories are the live preview.

```mermaid
flowchart TB
  subgraph today["wired today"]
    entry["ribbon / sync-with-anki<br/>NotePalace.openSyncDialog"]
    modal["SyncDialogModal<br/>React root"]
    host["SyncDialogHost<br/>plan / phase / summary"]
    plan["planSync<br/>commands/sync"]
    dialog["SyncDialog"]
    header["SyncHeader"]
    screen["screenFor(view)"]
    phase["phaseContent(phase)"]
    scanning["SyncScanning"]
    failed["SyncFailed"]
    review["SyncReview"]
    body["SyncBody<br/>sections and counts"]
    empty["SyncEmpty"]
    footer["SyncFooter"]
    entry --> modal
    modal --> host
    host --> plan
    host --> dialog
    dialog --> header
    dialog --> screen
    screen --> phase
    phase --> scanning
    phase --> failed
    phase --> review
    review --> body
    review -->|"no sections"| empty
    dialog --> footer
  end

  subgraph view_only["view only (#182)"]
    mapping["SyncMappingList"]
    running["SyncApplying / SyncResult"]
    rows["note rows<br/>conflict choice / deletion confirmation"]
    screen -.->|"mapping"| mapping
    phase -.->|"applying / done / stopped"| running
    body -.->|"rows"| rows
  end

  summary["SyncSummary"]
  kit["Button / StatusChip<br/>NoteDetails / List / ListRow"]

  review --> summary
  empty --> summary
  footer --> kit
  body --> kit
  rows --> kit
```

The tree is composition: every solid edge is a JSX child or a function call. The only wired path today is `ribbon / sync-with-anki -> openSyncDialog -> SyncDialogModal -> SyncDialogHost -> planSync -> SyncDialog -> screenFor -> phaseContent -> SyncReview or SyncEmpty`; `SyncReview` renders `SyncSummary` and `SyncBody`, and `SyncFooter` renders `Close`. The host starts one plan when the modal opens: a plan with sections reaches review, a plan without sections reaches empty, and a failure reaches failed with Retry.

The mapping branch, the applying/done/stopped phases, the note and conflict rows and the deletion confirmation remain `view only`. The scanning count is static until #214. The gallery stories are where the unwired branches can be seen today.

| Part | Source |
| --- | --- |
| entry points | [`main.ts`](../main.ts), [`commands.ts`](../src/services/commands/sync/commands.ts) |
| modal adapter | [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts) |
| host | [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx) |
| shell | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx) |
| screens | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncMappingList.tsx`](../src/gui/sync-dialog/components/SyncMappingList.tsx) |
| phases | [`phases/`](../src/gui/sync-dialog/phases) |
| review composition | [`SyncReview.tsx`](../src/gui/sync-dialog/phases/SyncReview.tsx), [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx), [`SyncNoteRow.tsx`](../src/gui/sync-dialog/components/SyncNoteRow.tsx), [`SyncReferenceRow.tsx`](../src/gui/sync-dialog/components/SyncReferenceRow.tsx), [`SyncConflictChoice.tsx`](../src/gui/sync-dialog/components/SyncConflictChoice.tsx) |
| shared kit | [`src/gui/shared/`](../src/gui/shared), [`Button.tsx`](../src/gui/components/Button.tsx) |

| Contract | Owner | Consumer |
| --- | --- | --- |
| `SyncDialogActions` | [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx) | `SyncDialogModal`, `main.ts` |
| `SyncDialogPhase`, `SyncDialogView`, `SyncSummaryCounts` | [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`SyncSummary.tsx`](../src/gui/sync-dialog/components/SyncSummary.tsx) | `SyncDialog`, `SyncDialogHost`, `SyncDialogModal` |
| `SyncPlan` | [`contract.ts`](../src/services/commands/sync/contract.ts) | `SyncDialogHost`, `main.ts` |
| `SyncReport`, `SyncDeckReport` | [`report.ts`](../src/services/commands/sync/report.ts) | `SyncDialog`, `SyncReview`, `SyncBody`, `SyncDialogHost` |
| `SyncRows` | [`SyncBody.tsx`](../src/gui/sync-dialog/components/SyncBody.tsx) | `SyncDialog`, `SyncReview`, `SyncBody` |
| `SyncMappingModel`, `FieldMapping` | [`SyncMappingList.tsx`](../src/gui/sync-dialog/components/SyncMappingList.tsx), [`field-mapping.ts`](../src/entities/field-mapping.ts) | `SyncMappingList` |
