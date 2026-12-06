# Manual 04 - Deletion in scope

Prepare before each case: `pnpm run manual:prepare-test deletion`. Sync scope:
`manual`. Scoped: `manual::clean`.
Reference: `reference::clean` (outside `manual`; do not edit). Both start as
clean pairs and share `manual-clean.png`.

## A - delete in Anki

1. Delete the scoped note in Anki.
2. Sync. Only the scoped vault note is under `Deletions`; confirm.
3. Check: vault note and record gone; reference and `manual-clean.png`
   unchanged.

## B - delete in Obsidian

1. Prepare again.
2. Delete the scoped vault note in Obsidian.
3. Sync. Only the scoped Anki note is under `Deletions`; confirm.
4. Check: Anki note and record gone; vault file absent; reference and
   `manual-clean.png` unchanged.

- [ ] A: only the scoped vault note is under `Deletions`; after confirmation it
      and its record are gone.
- [ ] B: only the scoped Anki note is under `Deletions`; after confirmation it
      and its record are gone.
- [ ] `manual-clean.png` and the reference pair are unchanged after both runs.
