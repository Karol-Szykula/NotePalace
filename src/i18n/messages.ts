const en = {
  wizard: {
    next: "Next \u2192",
    export: "Export",
    import: "Import",
    cancel: "Cancel",
    back: "\u2190 Back",
    ok: "OK",
    finish: "Finish",
    prevPage: "\u2190 Prev",
    nextPage: "Next \u2192",
  },
  report: {
    created: "Created: {count}",
    updated: "updated: {count}",
    skipped: "skipped: {count}",
    mediaFiles: "media files: {count}",
    skippedUnmapped: "skipped without pack: {count}",
    changedSincePreview: "{count} changed since the preview",
    leftToSync: "left to Sync: {count}",
    skippedDeleted: "skipped as deleted: {count}",
    forced: "forced: {count}",
    overwritten: "overwritten: {count}",
    unchanged: "unchanged: {count}",
    mediaNotImported: "media not imported: {count}",
    vanishedFromDeck: "{count} no longer in the deck",
    folders: "folders: {count}",
    skippedNewerInVault: "skipped (newer in Obsidian): {count}",
    skippedLeftToSync: "left to Sync (no file): {count}",
    duplicated: "duplicated: {count} ({details})",
    duplicateDetail: "{id}: {paths}",
    invalidFiles: "files holding more than one note: {count} ({details})",
    invalidFileDetail: "{path} ({blocks} blocks)",
    purgeDuplicated: ", {count} duplicated",
    purgeInvalid: ", {count} in files with several notes",
    cancelled: " (cancelled)",
    exporting: "Exporting\u2026",
    exportingProgress: "Exporting\u2026 {processed}/{total}",
    importing: "Importing\u2026",
    importingProgress: "Importing\u2026 {processed}/{total}",
    purgeLedger:
      "Ledger: forgot {forgotten} records (the import wizard will offer the ones Anki still has as new), kept {kept}{outOfScope}{duplicated}{invalid}{unreadable}.",
    purgeOutOfScope: ", {count} in ignored folders",
    purgeUnreadable: ", {count} unreadable",
  },
  notice: {
    noImportYet: "No wizard import yet. Run Import deck from Anki first.",
    ankiNotConnected: "Error: Anki must be open with AnkiConnect installed.",
    syncFailed: "Sync failed: {error}",
    syncNoteNotLinked:
      "Sync current note: this block has no tracked Anki note. Export or import it first.",
    syncNoteUnavailable:
      "Sync current note: open a note with a note-form block first.",
    syncNoteUntracked:
      "Sync current note: its deck is not tracked. Import or sync the deck first.",
    syncNoteDuplicated:
      "This note id is duplicated in: {paths}. Nothing was changed.",
    syncNoteInvalid:
      "This file holds more than one note-form block ({paths}). A file can hold only one note, so nothing was changed.",
    singleNotePerFile:
      "This file already holds a note-form block. A file can hold only one note.",
    permissionGranted: "Anki Connect permission granted",
    permissionNotGranted: "AnkiConnect permission not granted",
    ankiWorks: "Anki works",
    ankiNotConnectedShort: "Anki is not connected",
    ankiError: "Something went wrong, is Anki open?",
    resetFailed: "Reset failed: {error}",
    exportFailed: "Export failed: {error}",
    importFailed: "Import failed: {error}",
    purgeFailed: "Purge ledger failed: {error}",
  },
  errors: {
    ankiNotConnected: "Error: Anki must be open with AnkiConnect installed.",
    couldNotReadVault: "Error: could not read vault notes.",
    couldNotLoadNotes: "Error: could not load notes.",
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
    ignoredDirectories: "Ignored directories",
    ignoredDesc:
      "Comma-separated list of directories to skip when generating cards (e.g. templates, daily-notes).",
    ignoredPlaceholder: "templates, daily-notes",
  },
  preview: {
    noteCount: {
      one: "1 note",
      other: "{count} notes",
    },
    recreatedWarning: {
      one: "This re-creates 1 note you deleted in {location}.",
      other: "This re-creates {count} notes you deleted in {location}.",
    },
    duplicateWarning: {
      one: "Duplicated note id: {ids}. It is skipped until one copy is removed.",
      other:
        "Duplicated note ids: {ids}. They are skipped until one copy is removed.",
    },
    duplicatedRow: "duplicated note id: fix the vault copy first.",
    invalidFilesWarning: {
      one: "1 file holds more than one note and is skipped: {files}.",
      other: "{count} files hold more than one note and are skipped: {files}.",
    },
    invalidFileDetail: "{path} ({blocks} blocks)",
    invalidRow:
      "this file holds more than one note-form block: remove the extra blocks.",
    notesToImport: "Notes to import: {selected}/{total}.",
    notesToExport: "Notes to export: {selected}/{total}.",
    selectionNotice: "Nothing is selected yet: {reasons}. {action}",
    actionAll:
      "The force-all switch below takes Obsidian's version of every remaining note.",
    actionAllAnki:
      "The force-all switch below takes Anki's version of every remaining note.",
    noNotes: "No notes to display.",
    noDecks: "No decks found.",
    loading: "Loading notes\u2026",
    loadingProgress: "Loading notes\u2026 {current}/{total}",
    error: "Error: could not load notes.",
    alreadyUpToDate: "Both sides match: nothing to write.",
    newerInAnki: "Newer in Anki: skipped, use Sync.",
    newerInVault: "Newer in Obsidian: skipped, use Sync.",
    editedInBoth: "edited in both places",
    notExportedYet: "not exported yet",
    alreadyUpToDateShort: "already up to date",
    newerInAnkiShort: "with a newer version in Anki",
    newerInVaultShort: "with newer Obsidian edits",
    noFileShort: "with no file in Obsidian",
    noReadableBlock:
      "No file: no readable note-form block for this id, Sync decides.",
    idNowhereInVault: "No file: this id is nowhere in the vault, Sync decides.",
    notImportedYet: "not imported yet",
    selectColumn: "Select",
    forceColumn: "Force",
    selectAllOnPage: "Select all notes on this page",
    forceAllOnPage: "Force all notes on this page",
    selectRow: "Select {summary}",
    noteColumn: "Note",
    expandRow: "Expand {summary}",
    collapseRow: "Collapse {summary}",
    expandAll: "Expand all",
    collapseAll: "Collapse all",
    searchLabel: "Search notes",
    searchPlaceholder: "Search notes\u2026",
    clearSearch: "Clear search",
    noSearchMatches: "No notes match \u201c{query}\u201d.",
    scopedNoMatch:
      "This note isn\u2019t in \u201c{deck}\u201d. Clear the search to see all notes.",
    scopeUnavailable:
      "Opened without a note: the active note has no note-form block, or its deck could not be found.",
    detailsBack: "Back",
    detailsTags: "Tags",
    detailsModel: "Model",
    detailsPath: "File",
    detailsRationale: "Rationale",
    outcome: {
      create: "Create",
      overwrite: "Overwrite",
      skip: "Skip",
      conflict: "Conflict",
      quiet: "Up to date",
      missing: "Missing",
    },
  },
  deck: {
    title: "Deck",
    notesTitle: "Notes",
    saveTitle: "Save",
    fieldsTitle: "Fields",
    selectPrompt: "Select a deck:",
    connecting: "Connecting to Anki\u2026",
    readingVault: "Reading vault\u2026",
    noDecks: "No decks found.",
    noDecksInAnki: "No decks found in Anki.",
    noExportableNotes: "No exportable notes found in the vault.",
    alreadyInObsidian: "Already in Obsidian",
    alreadyInAnki: "Already in Anki",
    selectImportPrompt: "Select a deck to import:",
    selectExportPrompt: "Select a folder to export:",
    alreadyInTarget: "Already in target",
    emptyDeck: "Empty deck",
    columns: {
      deck: "Deck",
      imported: "Imported",
    },
  },
  fieldMapping: {
    title: 'Map fields for deck "{deckName}":',
    loading: "Loading note types\u2026",
    noNotes: "No notes found in this deck.",
    error: "Error: Anki must be open with AnkiConnect installed.",
    recognized: "Recognized",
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
      "Edited in both Anki and Obsidian \u2014 the newest version wins on sync.",
    ankiDeleted:
      "Deleted in Anki \u2014 sync will remove this note from the vault.",
  },
  decision: {
    ankiOnly: {
      neverImported: {
        export: { rationale: "Anki only: the import wizard brings it in." },
        import: { rationale: "Anki only: creates the file." },
        sync: { rationale: "Untracked Anki note: counted as needing import." },
      },
      fileDeleted: {
        export: { rationale: "File gone: Sync decides, nothing to push." },
        import: {
          rationale: "File gone: Sync decides, forcing re-creates it.",
          forcedOutcome: "re-creates the file you deleted.",
        },
        sync: {
          rationale:
            "No file: Sync resurrects it when Anki changed after the deletion, otherwise forgets it.",
        },
      },
    },
    linked: {
      unenrolled: {
        export: {
          rationale: "Has an id but no record: enrols it, writes nothing.",
        },
        import: {
          rationale:
            "Has an id but no record: enrols it, rewrites the same file.",
        },
        sync: { rationale: "Enrolling is the wizards' job." },
      },
    },
    synced: {
      clean: {
        export: { rationale: "Both sides match: nothing to write." },
        import: {
          rationale: "Both sides match: rewrites nothing.",
          forcedOutcome: "rewrites the same content.",
        },
        sync: { rationale: "Both sides match: nothing to do." },
      },
      ankiNewer: {
        export: {
          rationale: "Newer in Anki: skipped, use Sync.",
          forcedOutcome: "overwrites Anki.",
        },
        import: { rationale: "Newer in Anki: overwrites your file." },
        sync: { rationale: "Newer in Anki: refreshes the vault file." },
      },
      vaultNewer: {
        export: { rationale: "Newer in Obsidian: pushes to Anki." },
        import: {
          rationale: "Newer in Obsidian: skipped, use Sync.",
          forcedOutcome: "overwrites your newer edits.",
        },
        sync: { rationale: "Newer in Obsidian: pushes to Anki." },
      },
      diverged: {
        export: {
          rationale: "Edited in both: skipped, use Sync.",
          forcedOutcome: "overwrites Anki.",
        },
        import: {
          rationale: "Edited in both: newest wins on Sync.",
          forcedOutcome: "overwrites your newer edits.",
        },
        sync: { rationale: "Edited in both: the newer side wins." },
      },
    },
    vaultOnly: {
      unexported: {
        export: {
          rationale: "Vault only: creates the Anki note, writes the id back.",
        },
        import: { rationale: "Vault only: the export wizard creates it." },
        sync: { rationale: "Vault only: the export wizard creates it." },
      },
      unenrolled: {
        export: {
          rationale: "Has an id but no record: enrols it, writes nothing.",
        },
        import: {
          rationale:
            "Has an id but no record: enrols it, rewrites the same file.",
        },
        sync: { rationale: "Enrolling is the wizards' job." },
      },
      ankiDeleted: {
        export: {
          rationale: "Gone from Anki: Sync applies the deletion.",
          forcedOutcome: "re-creates it in Anki.",
        },
        import: { rationale: "Gone from Anki: Sync deletes the file." },
        sync: {
          rationale: "Gone from Anki: Sync removes the block from the vault.",
        },
      },
    },
    orphaned: {
      export: {
        rationale: "Only a stale record left: Purge ledger forgets it.",
      },
      import: {
        rationale: "Only a stale record left: Purge ledger forgets it.",
      },
      sync: {
        rationale: "Only a stale record left: Purge ledger forgets it.",
      },
    },
  },
  force: {
    label: "Forced",
    none: "no force",
    outcome: "{force}: {outcome}",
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
    unreadableFile:
      "Error: could not read this file, so the note-form block is not shown.",
    renderError: "Error: could not render the field.",
    tags: "Tags",
    text: "Text",
  },
  status: {
    anki: "Anki",
  },
  sync: {
    deckLine:
      "{deck}: {refreshed} refreshed, {pushed} pushed, {upToDate} up to date, {missing} missing, {skippedUnmapped} skipped without pack",
    planFills: {
      one: "1 block id would be filled",
      other: "{count} block ids would be filled",
    },
    planTitle: "Sync plan (dry run)",
    summary:
      "Sync: {refreshed} refreshed, {pushed} pushed, {upToDate} up to date, {missing} missing, {deleted} deleted, {purgedRecords} records forgotten, {enrolled} enrolled, {skippedUnmapped} skipped without pack",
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
    export: {
      deck: "Vault deck name",
      description: "Export a vault folder or deck to Anki",
      dryRun: "Preview the export plan without writing to Anki or the vault",
      force: "Force Obsidian's version over notes skipped as out of scope",
      format: "Output format: text (default) or json",
      invalidFormat: "Unknown format: {format}. Use text or json.",
      noBlocks: "No note-form blocks found for {scope}.",
      path: "Vault folder path",
      pathInvalid: "Path must name a vault folder: {path}.",
      planScope: "Scope: {scope}",
      planTitle: "Export plan (dry run)",
      scopeConflict: "Pass either deck=<name> or path=<folder>, not both.",
      scopeDeck: "deck={deck}",
      scopeMissing: "Missing scope: pass deck=<name> or path=<folder>.",
      scopePath: "path={path}",
    },
    import: {
      deck: "Deck name",
      deckMissing: "Missing deck: pass deck=<name>.",
      deckNotFound: "Deck not found: {deck}.",
      description: "Import a deck from Anki",
      dryRun: "Preview the import plan without writing",
      force: "Force Anki's version over notes skipped as out of scope",
      format: "Output format: text (default) or json",
      invalidFormat: "Unknown format: {format}. Use text or json.",
      planFolders: {
        one: "1 folder",
        other: "{count} folders",
      },
      planNotes: {
        one: "1 note",
        other: "{count} notes",
      },
      planSummary: "Would import {notes} into {folders}",
      planTitle: "Import plan (dry run)",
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
      noImports: "No tracked decks. Run an import first.",
    },
  },
  commandNames: {
    sync: "Sync all tracked decks",
    importDeck: "Import deck from Anki",
    exportDeck: "Export deck to Anki",
    importNote: "Import current note from Anki",
    exportNote: "Export current note to Anki",
    syncNote: "Sync current note with Anki",
    purgeLedger: "Purge ledger",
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
      "Plugin data reset: {records} note records, {snapshots} deck snapshots, {mappings} field mappings, {packs} note packs. Anki and your notes in the vault are untouched.",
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
