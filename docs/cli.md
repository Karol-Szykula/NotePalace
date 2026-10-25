# NotePalace CLI

NotePalace registers five commands with the Obsidian CLI. The CLI requires the
Obsidian desktop app with **Settings → General → Command line interface**
enabled.

Run `obsidian help notepalace:<command>` to see the command description and
flags. Flag descriptions come from the plugin's `CliFlags` registration.

## Commands

| Command | Required | Optional |
|---|---|---|
| `notepalace:import` | `deck=<name>` | `force`, `dry-run`, `format=<text\|json>` |
| `notepalace:export` | `deck=<name>` or `path=<folder>` | `force`, `dry-run`, `format=<text\|json>` |
| `notepalace:sync` | - | `dry-run`, `format=<text\|json>` |
| `notepalace:status` | - | `format=<text\|json>` |
| `notepalace:decks` | - | `format=<text\|json>` |

`notepalace:export` takes exactly one of `deck` or `path`. `path` is
recursive; `deck` matches the exact vault folder mapping without subdecks.

## JSON envelope

`format=json` returns one of two stable shapes.

Success:

```json
{
  "ok": true,
  "data": {}
}
```

Failure:

```json
{
  "ok": false,
  "error": {
    "code": "invalid_format",
    "message": "Unknown format: yaml. Use text or json."
  }
}
```

`code` is stable and not localized. `message` is human-readable and localized.
Text mode keeps the success output readable and starts failures with the
Obsidian CLI error convention:

```text
Error: Unknown format: yaml. Use text or json. (invalid_format)
```

If `format` itself is invalid, the failure is text even when another value was
requested, because no JSON mode can be selected.

## Exit status

The Obsidian CLI currently exits with code `0` for plugin command failures. The
plugin API (`registerCliHandler`) has no channel for setting the process exit
code, so NotePalace cannot make `obsidian notepalace:*` exit non-zero.

Commands signal failure in-band instead:

- JSON: inspect `ok`; a failed command has `ok: false`.
- Text: inspect the leading `Error:` prefix.

For scripts that need a non-zero shell status, check the JSON flag:

```sh
obsidian notepalace:status format=json | jq -e '.ok' >/dev/null
```

This is a limitation of the current Obsidian CLI, not of an individual
command.

## Success data

### `notepalace:sync`

A live run returns a `SyncReport`:

```json
{
  "decks": [
    {
      "deckName": "Languages",
      "missing": 0,
      "pushed": 0,
      "refreshed": 1,
      "skippedUnmapped": 0,
      "upToDate": 2
    }
  ],
  "deleted": 0,
  "duplicated": 0,
  "duplicates": [],
  "enrolled": 0,
  "invalid": 0,
  "invalidFiles": [],
  "purgedRecords": 0
}
```

`duplicates` is `{ noteId, occurrences, paths }[]`; `duplicated` is the number
of duplicated ids. Duplicated notes are skipped until one copy is removed.

`invalidFiles` is `{ path, blocks }[]`; `invalid` is the number of files that
hold more than one note-form block. Their notes are skipped until one block is
removed.

A `dry-run` returns the sync plan instead. Its top-level fields are:

- `blockIdFills`: `{ path, preview, assignments: { hash, noteId }[] }[]`
- `decks`: planned deck entries with `snapshot`, `report`, `importRequest` and
  `pushes`
- `deletions`: `{ noteId, path }[]`
- `enrollments`: `{ noteId, record }[]`
- `forgets`: `number[]`
- `report`: the predicted `SyncReport`

### `notepalace:import`

A live run returns an `ImportExecutionReport` with:
`cancelled`, `changedSincePreview`, `created`, `duplicated`, `duplicates`,
`folders`, `forced`, `invalid`, `invalidFiles`, `mediaFiles`,
`mediaNotImported`, `overwritten`, `skipped`,
`skippedLeftToSync`, `skippedNewerInVault`, `skippedUnmapped`, `syncedHashes`,
`syncedNotes` and `vanishedFromDeck`.

A `dry-run` returns:

```json
{
  "deckName": "Languages",
  "targetFolder": "",
  "force": false,
  "folders": [{ "folder": "Languages", "noteIds": [101, 102] }],
  "media": ["image.png"],
  "report": {}
}
```

### `notepalace:export`

A live run returns an `ExportReport` with:
`changedSincePreview`, `created`, `duplicated`, `duplicates`, `enrolled`,
`exported`, `forced`, `invalid`, `invalidFiles`, `mediaFiles`, `skipped`,
`skippedConflicts`, `skippedDeleted`, `skippedForSync`,
`skippedModelMismatch`, `skippedUnmapped`, `skippedUnreadable`, `unchanged`
and `updated`.

`exported` is `{ action, file, noteId }[]` with `action` one of `created`,
`updated` or `enrolled`; it names every note the run touched and the vault file
it came from.

A `dry-run` returns:

```json
{
  "scope": { "kind": "path", "value": "Languages" },
  "force": false,
  "creates": [{ "deckName": "Languages", "file": "Languages/Q.md" }],
  "pushes": [{ "deckName": "Languages", "noteId": 101 }],
  "enrollments": [{ "file": "Languages/Linked.md", "noteId": 102 }],
  "media": ["image.png"],
  "report": {}
}
```

### `notepalace:status`

```json
{
  "counts": {
    "ankiOnly.neverImported": 0,
    "synced.clean": 2
  },
  "decks": ["Languages"]
}
```

`counts` contains every lifecycle status, zero-filled. `status` reads the
plugin ledger without contacting Anki or scanning the vault.

### `notepalace:decks`

```json
{
  "decks": ["Languages", "Medicine::Anatomy"]
}
```

## Error codes

| Code | Cause |
|---|---|
| `invalid_format` | `format` is neither `text` nor `json`. |
| `deck_missing` | Import was called without `deck`. |
| `deck_not_found` | The requested deck does not exist in Anki. |
| `scope_missing` | Export was called without `deck` or `path`. |
| `scope_conflict` | Export was called with both `deck` and `path`. |
| `path_invalid` | Export path normalizes to an empty folder. |
| `no_blocks` | Export scope contains no note-form blocks. |
| `no_imports` | Sync has no tracked decks from a previous import. |
| `anki_unreachable` | AnkiConnect could not be reached. |
| `anki_error` | AnkiConnect reported an action failure. |
| `command_failed` | Any other unclassified failure; also written to the plugin log. |

The matching human message is localized; the code never is.
