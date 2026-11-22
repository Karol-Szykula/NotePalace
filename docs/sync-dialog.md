# Sync Dialog

> Hand-written target for the sync dialog. The plan leg is wired today; the rest
> lands step by step. Each step updates the status labels; the last step closes
> the flow.

## Legend

- **planned** - the target in this document; the implementation step has not landed.
- **wired** - the plugin drives it today through `main.ts`: open, plan, scanning, review or empty, failed and Retry, the review's rows, conflict rows with their details and rationale, Push/Pull/Skip, the destructive confirmations, Apply into applying, done or failed with Retry re-planning, Map fields listing the plan's blocked models with their real Anki fields, Save writing the packs and returning through a re-plan, Close.
- **view only** - built and storied, not reachable yet: the stopped result (#235).

The flow draws calls solid and returns dashed; `AnkiConnect` is its only Anki
boundary and `Vault + settings` the Obsidian side. The composite draws props
thin, wired actions thick, and an action or screen the host does not reach yet
dashed; a dashed outline marks a view-only part (#182).

## 1. Sync flow

**Scope:** one sync run from Obsidian to Anki and back: the entries, the plugin host, the sync service, vault/settings/ledger, AnkiConnect and Anki. Not the dialog's child props (#226), not the state machine (#210), not Anki internals.  
**Source:** [`main.ts`](../main.ts), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx), [`src/services/commands/sync/`](../src/services/commands/sync), [`src/services/anki/`](../src/services/anki), [`src/services/vault/`](../src/services/vault), the AnkiConnect requirement in [`README.md`](../README.md).

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as Obsidian UI
  participant CLI as Obsidian CLI
  participant Plugin as Plugin host
  participant Sync as Sync service
  participant Vault as Vault + settings
  participant Conn as AnkiConnect
  participant Anki as Anki

  User->>UI: sync (ribbon / command)
  UI->>Plugin: open dialog
  Plugin->>Sync: plan()

  Sync->>Vault: read notes, settings, ledger
  Sync->>Conn: findNotes / notesInfo / decks / media
  Conn->>Anki: HTTP request
  Anki-->>Conn: HTTP response
  Conn-->>Sync: domain read models
  Sync-->>Plugin: scanned

  alt plan succeeds
    Sync-->>Plugin: plan + report
    Plugin-->>UI: scanning -> review / empty
  else plan fails
    Sync-->>Plugin: failure + reason
    Plugin-->>UI: failed + Retry
    User->>UI: Retry
    UI->>Plugin: retry
    Plugin->>Sync: plan()
  end

  opt mapping
    User->>UI: Map fields / Save
    UI->>Plugin: onMapFields / onMappingsChange
    Plugin->>Sync: discoverModels / saveMappings
    Sync->>Vault: read / write packs
    Sync->>Sync: re-plan
    Sync-->>Plugin: re-plan -> review
    Plugin-->>UI: scanning -> review
  end

  opt decisions
    User->>UI: Push / Pull / Skip
    UI->>Plugin: onChange
    Plugin->>Sync: setDecision
  end

  alt Apply
    User->>UI: Apply
    UI->>Plugin: onApply
    Plugin->>Sync: apply()
    Sync->>Vault: write files, settings, ledger
    Sync->>Conn: add / update / delete / media
    Conn->>Anki: HTTP request
    Sync-->>Plugin: progress + report
    Plugin-->>UI: applying -> done
  else Stop
    User->>UI: Stop
    UI->>Plugin: onStop
    Plugin->>Sync: stop()
    Sync-->>Plugin: stopped
    Plugin-->>UI: applying -> stopped
  end

  User->>UI: Close
  UI->>Plugin: close
  Plugin->>Sync: stop if running
  Plugin-->>UI: status bar

  opt CLI
    CLI->>Sync: same actions/service (no new flags)
  end

  Note over Conn: the only Anki boundary, AnkiConnect over HTTP on 127.0.0.1 port 8765
  Note over Anki: the collection behind AnkiConnect
  Note over Vault: vault, settings and ledger stay on the Obsidian side
  Note over Plugin: the dialog asks the plugin, no direct vault or Anki access
  Note over Sync: target flow, plan wired today
```

Rendered: [`diagrams/sync-dialog-flow.svg`](diagrams/sync-dialog-flow.svg).

**Wired today:** the ribbon and the `sync-with-anki` command open the dialog, `main.ts` builds `SyncDialogActions` with `plan` and `apply`, `SyncDialogHost` runs `planSync` and the dialog shows scanning, then review or empty; the review shows the rows the plan carries, including conflicts with their details and rationale. Each conflict takes Push, Pull or Skip; a destructive plan asks for each destructive case to be confirmed; Apply waits for both, then shows applying, done or a failure whose Retry re-plans. The CLI runs the same plan and apply with no flag and no new confirmation.

| Part | Source |
| --- | --- |
| Obsidian UI and CLI | [`main.ts`](../main.ts), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`commands.ts`](../src/services/commands/sync/commands.ts), [`register.ts`](../src/services/commands/register.ts) |
| plugin host and actions | [`main.ts`](../main.ts), [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx) (`SyncDialogActions`), [`contract.ts`](../src/services/commands/sync/contract.ts) (`SyncPlan`) |
| sync services | [`plan.ts`](../src/services/commands/sync/plan.ts), [`apply.ts`](../src/services/commands/sync/apply.ts), [`report.ts`](../src/services/commands/sync/report.ts), [`scan.ts`](../src/services/commands/sync/scan.ts) |
| Obsidian-side data | [`src/services/vault/`](../src/services/vault), [`settings.ts`](../src/conf/settings.ts), [`lifecycle-records.ts`](../src/services/notes/lifecycle-records.ts) |
| Anki boundary | [`anki.ts`](../src/services/anki/anki.ts), [`transport.ts`](../src/services/anki/transport.ts), [`README.md`](../README.md) |
| Anki | the collection behind AnkiConnect |

## 2. Dialog composite

**Scope:** the dialog's host, its props and the children that render them: `main.ts` builds `SyncDialogActions`, `SyncDialogModal` mounts `SyncDialogHost`, the host owns the screen state, `SyncDialog` stays presentational. Not the end-to-end flow (§1), not the phase transitions (§3), not the sync engine.  
**Source:** [`main.ts`](../main.ts), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx), [`SyncDialog.tsx`](../src/gui/sync-dialog/SyncDialog.tsx), [`components/`](../src/gui/sync-dialog/components), [`phases/`](../src/gui/sync-dialog/phases), [`contract.ts`](../src/services/commands/sync/contract.ts).

```mermaid
flowchart TB
  main["main.ts"] -->|"SyncDialogActions"| modal["SyncDialogModal"]
  modal -->|"actions, onClose"| host["SyncDialogHost<br/>plan, failure, scanned"]
  host ==>|"plan()"| plan["planSync"]
  plan -->|"SyncPlan"| host
  host -->|"phase, summary, onClose"| dialog["SyncDialog<br/>phase?, summary?, view?"]
  dialog --> footer["SyncFooter"]

  dialog -->|"phase"| run["phaseContent(phase)"]
  dialog ==>|"view (#230)"| screen["screenFor(view)"]

  run -->|"scanned"| scanning["SyncScanning"]
  run -->|"reason, Retry"| failed["SyncFailed"]
  run -->|"report, rows"| review["SyncReview"]
  run -->|"summary"| empty["SyncEmpty"]
  run -->|"applying"| applying["SyncApplying"]
  run ==>|"done"| result["SyncResult"]
  run -.->|"stopped (#235)"| result

  review -->|"summary ?? emptySummary"| summary["SyncSummary"]
  review -->|"rows ?? reportRows"| body["SyncBody"]
  body -->|"sections"| section["SyncSection<br/>isOpenByDefault"]
  section --> note["SyncNoteRow<br/>isExpandedByDefault?"]
  section --> reference["SyncReferenceRow"]
  note --> choice["SyncConflictChoice"]

  screen -->|"models, mappings"| mappingList["SyncMappingList"]
  screen -->|"isDirty, Save, Back"| mapfooter["SyncMappingFooter"]
  mappingList -->|"mapping"| fields["ModelFields<br/>mapping[field] ?? skippedTarget"]

  footer ==>|"onClose"| modal
  failed ==>|"onRetry"| host
  review ==>|"apply (#234)"| host
  body ==>|"onMapFields (#230)"| host
  choice ==>|"onConflictChoice (#233)"| host
  mappingList ==>|"onMappingsChange (#230)"| host
  mapfooter ==>|"save / cancel (#231)"| host
  applying -.->|"stop (#235)"| host
```

Rendered: [`diagrams/sync-dialog-composite.svg`](diagrams/sync-dialog-composite.svg).

The mapping screen is wired through `view` (#230/#231): `models`, `mappings`,
`isDirty`, `onSave`, `onCancel` and `onMappingsChange`. The review emits
`onMapFields` (#230) and each conflict row emits `onConflictChoice` (#233);
Apply (#234) passes the decisions and the destructive confirmations to the
host, which settles on applying, done or failed. The applying phase will emit
`stop` (#235).
