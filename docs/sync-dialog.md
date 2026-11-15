# Sync Dialog

> Hand-written target for the sync flow. The plan leg is wired today; the rest
> lands step by step. Each step updates the status labels; the last step closes
> the flow.

## Legend

Solid arrows are calls; dashed arrows are returns. `AnkiConnect` is the only Anki
boundary; `Vault + settings` is the Obsidian side. The UI and the CLI never talk
to either directly.

- **planned** - the target in this document; the implementation step has not landed.
- **wired** - the plugin drives it today through `main.ts`: open, plan, scanning, review or empty, failed and Retry, Close.
- **view only** - built and storied, not reachable yet.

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

**Wired today:** the ribbon and the `sync-with-anki` command open the dialog, `main.ts` builds `SyncDialogActions` with `plan`, `SyncDialogHost` runs `planSync` and the dialog shows scanning, then review or empty; a failure shows the reason and Retry; Close. The CLI runs the same plan and apply and gains no flag.

**Target:** the scan count, the rows, mapping with `discoverModels`/`saveMappings` and the saved re-plan, conflicts with their choices, Apply with progress and stop, Close stopping the run and the status bar, and the end-to-end proof. The dialog's child props are #226; the phase/view transitions are the state machine in #210.

| Part | Source |
| --- | --- |
| Obsidian UI and CLI | [`main.ts`](../main.ts), [`SyncDialogModal.ts`](../src/gui/sync-dialog/SyncDialogModal.ts), [`commands.ts`](../src/services/commands/sync/commands.ts), [`register.ts`](../src/services/commands/register.ts) |
| plugin host and actions | [`main.ts`](../main.ts), [`SyncDialogHost.tsx`](../src/gui/sync-dialog/SyncDialogHost.tsx) (`SyncDialogActions`), [`contract.ts`](../src/services/commands/sync/contract.ts) (`SyncPlan`) |
| sync services | [`plan.ts`](../src/services/commands/sync/plan.ts), [`apply.ts`](../src/services/commands/sync/apply.ts), [`report.ts`](../src/services/commands/sync/report.ts), [`scan.ts`](../src/services/commands/sync/scan.ts) |
| Obsidian-side data | [`src/services/vault/`](../src/services/vault), [`settings`](../src/conf/settings), [`lifecycle-records.ts`](../src/services/notes/lifecycle-records.ts) |
| Anki boundary | [`anki.ts`](../src/services/anki/anki.ts), [`transport.ts`](../src/services/anki/transport.ts), [`README.md`](../README.md) |
| Anki | the collection behind AnkiConnect |


