# Manual test vault

`pnpm run manual:prepare-test [scenario] [--keep]` starts a disposable manual
session: a fresh Anki profile and a temporary Obsidian vault, seeded with the
selected scenario's seed. It leaves Anki and Obsidian open for the walk and
returns. Run the command again to stop the previous manual session and start
from clean data.

- `scenario` is an id (`02`, `2`) or a slug (`conflict`). Without it, all four
  seeds and all six scenario cards are seeded.
- The seeds are `clean` (02 conflict, 04 deletion, 05 no-op), `import` (01
  import), `mapping` (03 mapping) and `export` (06 export). Every scenario and
  every case is prepared separately; 02 prepares again before each
  Push/Pull/Skip and 04 again for its B case.
- The `export` seed starts with no `manual` or `reference` deck; both blocks
  have no id and carry `manual-export.png`. Anki starts without the image; the
  export creates `manual` and `manual::export` and stores it.
- The temporary Anki profile is empty: no decks, cards, media, tags or
  notetypes from an earlier run survive. `Default` stays and must have no
  cards.
- Personal Anki and Obsidian instances stay open; the session uses a separate
  Anki profile and a temporary Obsidian user data directory.
- Obsidian asks once for **Trust author and enable plugins**. Click it to load
  NotePalace.
- `--keep` keeps the temporary session directories and processes when the
  command fails, and prints their path. A normal failure cleans up.

The command requires a built plugin (`pnpm run build`) and AnkiConnect. Set
`OBSIDIAN_BIN` if Obsidian is not installed at `/usr/bin/obsidian`. It does not
modify `docs/test-vault`; the temporary vault is generated separately.
