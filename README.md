# NotePalace

An Obsidian plugin that turns your vault into an Anki deck: import Anki notes as note blocks, edit them in Markdown, and keep both sides in sync.

## Requirements

- Obsidian 1.14.0 or newer (desktop).
- [Anki](https://apps.ankiweb.net/) with the [AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on, listening on `127.0.0.1:8765`.

## Install

- **Beta (BRAT):** install [BRAT](https://github.com/TfTHacker/obsidian42-brat), then follow [Beta testing with BRAT](#beta-testing-with-brat).
- **Community directory:** search for *NotePalace* in *Settings → Community plugins → Browse*.
- **Manual:** download `main.js`, `manifest.json` and `styles.css` from the latest release into `<vault>/.obsidian/plugins/notepalace/`, then enable the plugin. The release also carries `NOTICE` and `LICENSE`; `main.js` includes the MIT notice.

## Beta testing with BRAT

1. Install and enable [BRAT](https://github.com/TfTHacker/obsidian42-brat) from *Settings → Community plugins → Browse*.
2. Open the command palette and run `BRAT: Add a beta plugin for testing`.
3. Enter `Karol-Szykula/NotePalace`, choose the latest beta or a frozen tag, and add it.
4. In *Settings → Community plugins*, refresh the list and enable *NotePalace*.
5. Update with `BRAT: Check for updates to all beta plugins and UPDATE`, or enable auto-update in BRAT settings. Use `BRAT: Add a beta plugin with frozen version based on a release tag` to pin a version.

After a `0.8.0-beta.N` release, Obsidian's normal updater does not pick up stable `0.8.0`; BRAT users update through BRAT, and `0.8.1` resumes normal updates.

## Commands

| Command (id) | What it does |
|---|---|
| Sync all tracked decks (`sync-with-anki`) | Two-way sync of tracked notes; only command that updates on either side |
| Insert note form (`insert-note-form`) | Inserts a validated note block at the cursor |
| New note file (`new-note-form-file`) | Creates a new note file with a note form |
| New cloze note file (`new-cloze-note-file`) | Creates a new cloze note file |

## CLI

NotePalace registers these commands with the [Obsidian CLI](https://help.obsidian.md/cli):

| Command | What it does |
|---|---|
| `notepalace:sync` | Syncs the tracked decks, or previews with `dry-run` |
| `notepalace:status` | Reports ledger lifecycle counts and tracked decks |
| `notepalace:decks` | Lists the decks Anki knows |

All commands accept `format=json`. JSON uses `{ "ok": true, "data": ... }` on
success and `{ "ok": false, "error": { "code", "message" } }` on failure.
Obsidian CLI currently exits `0` even for command failures, so scripts should
check `ok` in JSON or the `Error:` prefix in text mode. The complete schemas,
error codes and exit-status note live in [docs/cli.md](./docs/cli.md).

## Documentation

- [Architecture](./docs/architecture.md)
- [CLI](./docs/cli.md)
- [Note lifecycle and decision tables](./docs/state-machine.md)
- [Sync dialog](./docs/sync-dialog.md)

## Network use

The plugin talks only to AnkiConnect on your own machine, over HTTP at `http://127.0.0.1:8765`. It sends no data anywhere else.

## Credits

NotePalace builds on two MIT-licensed projects, whose copyright notices are kept in [NOTICE](./NOTICE):

- [Flashcards](https://github.com/reuseman/flashcards-obsidian) by Alex Colucci.
- [Better Flashcards](https://github.com/mihirpatel1112/better-flashcards) by Mihir Patel, Alex Colucci and Noah Rousell.

## License

NotePalace is [AGPL-3.0-only](./LICENSE) except the MIT files listed in [NOTICE](./NOTICE); © 2026 Karol Szykuła for the AGPL portions.

The MIT portions remain under the MIT License with the copyright notices in NOTICE. You may use, study, modify and share the AGPL portions under the AGPL. If you want to use the AGPL portions without the AGPL's source-sharing obligations, a commercial license is available on request; the MIT portions remain under MIT.
