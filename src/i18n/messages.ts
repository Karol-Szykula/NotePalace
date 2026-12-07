const en = {
  report: {
    duplicated: "duplicated: {count} ({details})",
    duplicateDetail: "{id}: {paths}",
    invalidFiles: "files holding more than one note: {count} ({details})",
    invalidFileDetail: "{path} ({blocks} blocks)",
  },
  notice: {
    singleNotePerFile:
      "This file already holds a note-form block. A file can hold only one note.",
    permissionGranted: "Anki Connect permission granted",
    permissionNotGranted: "AnkiConnect permission not granted",
    ankiWorks: "Anki works",
    ankiNotConnectedShort: "Anki is not connected",
    ankiError: "Something went wrong, is Anki open?",
    resetFailed: "Reset failed: {error}",
    settingsSaveFailed: "Saving the settings failed: {reason}",
  },
  settings: {
    givePermission: "Give Permission",
    permissionDesc:
      "This needs to be done only one time. Open Anki and click the button to grant permission.",
    permissionDescSecondLine: "Be aware that AnkiConnect must be installed.",
    grantPermission: "Grant Permission",
    testAnki: "Test Anki",
    testDesc: "Test that connection between Anki and Obsidian actually works.",
    testButton: "Test",
    syncScope: "Sync scope",
    deckName: "Deck name",
    deckNameDesc:
      "The Anki deck and the vault folder share this name; their subdecks and subfolders mirror each other. Leave empty to use the whole vault and every deck.",
    deckNamePlaceholder: "Languages",
  },
  preview: {
    detailsBack: "Back",
    detailsTags: "Tags",
    detailsModel: "Model",
    detailsPath: "File",
    detailsRationale: "Rationale",
  },
  fieldMapping: {
    columns: {
      field: "Field",
      sample: "Sample",
      target: "Target",
    },
    targets: {
      front: "Front",
      back: "Back",
      text: "Text",
      extra: "Extra",
      skip: "Skip",
    },
  },
  banners: {
    diverged:
      "Edited in both Anki and Obsidian — the next sync will ask which side wins.",
    ankiDeleted: "Deleted in Anki — sync will remove this note from the vault.",
  },
  decision: {
    ankiOnly: {
      neverImported: {
        sync: {
          rationale: "Untracked Anki note: counted as needing import.",
        },
      },
      fileDeleted: {
        sync: {
          rationale:
            "No file: Sync resurrects it when Anki changed after the deletion, otherwise deletes the Anki note after confirmation.",
        },
      },
    },
    linked: {
      unenrolled: {
        sync: {
          rationale: "Has an id but no record: enrolled without writing.",
        },
      },
    },
    synced: {
      clean: {
        sync: {
          rationale: "Both sides match: nothing to do.",
        },
      },
      ankiNewer: {
        sync: {
          rationale: "Newer in Anki: refreshes the vault file.",
        },
      },
      vaultNewer: {
        sync: {
          rationale: "Newer in Obsidian: pushes to Anki.",
        },
      },
      diverged: {
        sync: {
          rationale: "Edited in both: a sync asks which side wins.",
        },
      },
    },
    vaultOnly: {
      unexported: {
        sync: {
          rationale: "Vault only: a sync creates the Anki note.",
        },
      },
      unenrolled: {
        sync: {
          rationale: "Has an id but no record: enrolled without writing.",
        },
      },
      ankiDeleted: {
        sync: {
          rationale: "Gone from Anki: Sync removes the block from the vault.",
        },
      },
    },
    orphaned: {
      sync: {
        rationale: "Only a stale record left: the sync leaves it untouched.",
      },
    },
  },
  noteForm: {
    back: "Back",
    backExtra: "Back Extra",
    done: "Done",
    edit: "Edit",
    front: "Front",
    invalidBlock: "Invalid note-form block",
    multipleBlocks:
      "This file holds {count} note-form blocks. A file can hold only one note, so none of them is used here. Remove the extra blocks.",
    saveFailed: "Error: could not save the note-form block.",
    unreadableFile:
      "Error: could not read this file, so the note-form block is not shown.",
    renderError: "Error: could not render the field.",
    tags: "Tags",
    text: "Text",
  },
  status: {
    anki: "Anki",
  },
  syncDialog: {
    apply: "Apply",
    applyFailed: "Apply failed",
    applying: "Applying {applied} of {total}",
    cancel: "Cancel",
    categories: {
      conflicts: "Conflicts",
      deletions: "Deletions",
      duplicateIds: "Duplicate note ids",
      enrolled: "Enrolled",
      invalidFiles: "Invalid files",
      missingMedia: "Missing media",
      needsMapping: "Needs mapping",
      newInAnki: "New in Anki",
      pulledFromAnki: "Pulled from Anki",
      forgottenRecords: "Forgotten records",
      newInVault: "New in vault",
      onlyInAnki: "Only in Anki",
      outsideRoot: "Notes outside the root",
      skipped: "Skipped",
      upToDate: "Up to date",
      updatesPushed: "Updates pushed to Anki",
    },
    changes: {
      one: "1 change",
      other: "{count} changes",
    },
    chips: {
      conflict: {
        label: "Conflict",
        tooltip: "Both sides changed since the last sync.",
      },
      enrollment: {
        label: "Enrolled",
        tooltip: "Both sides agree; the note joins the ledger without a write.",
      },
      export: {
        label: "New",
        tooltip: "The note is only in the vault; the sync creates it in Anki.",
      },
      import: {
        label: "New",
        tooltip: "The note is only in Anki; the sync writes it to the vault.",
      },
      noPack: {
        label: "No pack",
        tooltip: "No field pack is mapped to this model.",
      },
      noteDeletion: {
        label: "Delete",
        tooltip: "The vault file is gone; the Anki note will be deleted.",
      },
      push: {
        label: "Update",
        tooltip: "The vault side changed; the update goes to Anki.",
      },
      vaultDeletion: {
        label: "Delete",
        tooltip: "The Anki note is gone; the vault file will be deleted.",
      },
    },
    close: "Close",
    copied: "Copied",
    copyFailed: "Copying the report failed",
    copyReport: "Copy report",
    conflictChoice: "Conflict",
    conflictPull: "Pull",
    conflictPullTooltip: "Pull from Anki",
    conflictPush: "Push",
    conflictPushTooltip: "Push to Anki",
    conflictSkip: "Skip",
    conflicts: {
      one: "1 conflict",
      other: "{count} conflicts",
    },
    confirmDeleteNotes: {
      one: "Delete 1 note from Anki",
      other: "Delete {count} notes from Anki",
    },
    confirmDeleteVault: {
      one: "Delete 1 note from the vault",
      other: "Delete {count} notes from the vault",
    },
    confirmForgetAnkiGone: {
      one: "Forget 1 record whose Anki note is gone",
      other: "Forget {count} records whose Anki note is gone",
    },
    decisionsLeft: {
      one: "1 decision left",
      other: "{count} decisions left",
    },
    deletions: {
      one: "1 deletion",
      other: "{count} deletions",
    },
    discard: "Discard",
    discardChanges: "Discard changes?",
    failed: "The scan failed",
    finished: {
      one: "Sync finished. 1 change.",
      other: "Sync finished. {count} changes.",
    },
    invalidBlocks: {
      one: "1 note-form block",
      other: "{count} note-form blocks",
    },
    keepEditing: "Keep editing",
    keepRunning: "Keep running",
    mapFields: "Map fields",
    noChanges: "No changes",
    noteId: "Note {id}",
    retry: "Retry",
    save: "Save",
    saveFailed: "Saving the mappings failed: {reason}",
    scanning: {
      one: "Scanning… 1 note",
      other: "Scanning… {count} notes",
    },
    scanningStatus: "Scanning",
    stop: "Stop",
    stopAndClose: "Stop the run and close?",
    stopAndCloseButton: "Stop and close",
    stopped: "Stopped after {applied} of {total} changes.",
    stopping: "Stopping…",
    syncing: "Syncing {applied} of {total}",
    title: "Sync with Anki",
    writingNote: "Writing: {title}",
  },
  sync: {
    deckLine:
      "{deck}: {created} created, {exported} exported, {pushed} pushed, {upToDate} up to date, {missing} missing, {conflicts} in conflict, {skippedImport} skipped by the import setting, {skippedUnmapped} skipped without pack, {awaitingImport} only in Anki",
    planFills: {
      one: "1 block id would be filled",
      other: "{count} block ids would be filled",
    },
    planTitle: "Sync plan (dry run)",
    outsideRoot: {
      one: "1 note is outside the deck folder and was left alone",
      other: "{count} notes are outside the deck folder and were left alone",
    },
    summary:
      "Sync: {created} created, {exported} exported, {pushed} pushed, {upToDate} up to date, {missing} missing, {deleted} deleted, {purgedRecords} records forgotten, {enrolled} enrolled, {conflicts} in conflict, {skippedImport} skipped by the import setting, {skippedUnmapped} skipped without pack, {awaitingImport} only in Anki",
  },
  cli: {
    error: {
      ankiAction: "Anki failed: {message}",
      ankiUnreachable:
        "Anki is not reachable. Open Anki with AnkiConnect installed.",
      commandFailed: "Command failed: {message}",
      text: "Error: {message} ({code})",
    },
    decks: {
      description: "List the decks Anki knows",
      empty: "No decks.",
      format: "Output format: text (default) or json",
      invalidFormat: "Unknown format: {format}. Use text or json.",
    },
    status: {
      count: "{status}: {count}",
      description: "Report tracked lifecycle counts and decks",
      format: "Output format: text (default) or json",
      invalidFormat: "Unknown format: {format}. Use text or json.",
      noDecks: "Tracked decks: none",
      trackedDecks: "Tracked decks: {decks}",
      trackedNotes: "Tracked notes: {count}",
    },
    sync: {
      description: "Sync the tracked decks with Anki",
      dryRun: "Preview the sync plan without writing",
      format: "Output format: text (default) or json",
      invalidFormat: "Unknown format: {format}. Use text or json.",
    },
  },
  commandNames: {
    sync: "Sync with Anki",
    insertNoteForm: "Insert note form",
    newNoteFile: "New note file",
    newClozeNoteFile: "New cloze note file",
  },
  dev: {
    resetCommand: "Dev: reset plugin data",
    resetConfirm:
      "The plugin forgets every link to Anki: note records, deck snapshots, field mappings and saved note packs. Your notes in the vault and Anki itself stay untouched, but the next import will offer your existing notes as new and re-exporting will create duplicates in Anki.",
    cancel: "Cancel",
    resetButton: "Reset everything",
    resetReport:
      "Plugin data reset: {records} note records, {mappings} field mappings, {packs} note packs. Anki and your notes in the vault are untouched.",
  },
} as const;

type LeafKeyPaths<RecordType> = {
  [Key in keyof RecordType & string]: RecordType[Key] extends string
    ? Key
    : `${Key}.${LeafKeyPaths<RecordType[Key]>}`;
}[keyof RecordType & string];

export type MessageKey = LeafKeyPaths<typeof en>;
export type LocaleId = "en";
export type MessageParams = Record<string, string | number>;

function interpolateMessageParams(
  template: string,
  params?: MessageParams,
): string {
  if (params === undefined) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return value === undefined ? "" : String(value);
  });
}

function lookupMessageTemplate(key: string): string | undefined {
  let value: unknown = en;
  for (const segment of key.split(".")) {
    if (value !== null && typeof value === "object" && segment in value) {
      value = (value as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return typeof value === "string" ? value : undefined;
}

export function resolveMessage(
  _locale: LocaleId,
  key: string,
  params?: MessageParams,
): string {
  const template = lookupMessageTemplate(key);
  return template === undefined
    ? key
    : interpolateMessageParams(template, params);
}

export function resolvePlural(
  locale: LocaleId,
  baseKey: string,
  count: number,
  params?: MessageParams,
): string {
  const category = new Intl.PluralRules(locale).select(count);
  const template =
    lookupMessageTemplate(`${baseKey}.${category}`) ??
    lookupMessageTemplate(`${baseKey}.other`);
  return template === undefined
    ? ""
    : interpolateMessageParams(template, { count, ...params });
}
