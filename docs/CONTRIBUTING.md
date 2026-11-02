# Contributing
Contributions via bug reports, bug fixes, are welcome. If you have ideas about features to be implemented, please open an issue so we can discuss the best way to implement it.

## How to build?
Clone the repository, install the dependencies with `pnpm`, and build with `pnpm run dev`. It automatically moves the files into `docs/test-vault` and hot reloads the plugin.

    $ git clone https://github.com/Karol-Szykula/NotePalace.git
    $ cd NotePalace
    ~/NotePalace$ pnpm install
    ~/NotePalace$ pnpm run dev

## How to refresh the Anki profile template?

The e2e suite starts Anki on a throwaway profile built from
`docker/e2e/anki/prefs21.db`, which already answered Anki's first-run dialogs.
Refresh it when the pinned Anki version changes, or when Anki starts showing a
dialog the template no longer covers:

    $ anki -b /tmp/anki-template
    # accept the interface language and any first-run dialog, then quit Anki
    $ cp /tmp/anki-template/prefs21.db docker/e2e/anki/prefs21.db
    $ rm -rf /tmp/anki-template

A fresh base directory also holds the collection and its backups; only
`prefs21.db` belongs in the repository.
