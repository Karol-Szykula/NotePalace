# Manual 04 - Deletion in scope

Prepare: `pnpm run manual:prepare-test deletion`. Scope: `manual`.
Scoped: `manual::04 - Deletion in scope`. Reference: `reference::04 - Reference
out of scope` (do not edit). Both start as clean pairs and share
`manual-04.png`.

## A - delete in Anki

1. Delete the scoped note in Anki.
2. Sync. Only the scoped vault note is under `Deletions`; confirm.
3. Check: vault note and record gone; reference and `manual-04.png` unchanged.

## B - delete in Obsidian

1. Prepare again.
2. Delete the scoped vault note in Obsidian.
3. Sync. Only the scoped Anki note is under `Deletions`; confirm.
4. Check: Anki note and record gone; vault file absent; reference and
   `manual-04.png` unchanged.

- [ ] A: only the scoped vault note is under `Deletions`; after confirmation it
      and its record are gone.
- [ ] B: only the scoped Anki note is under `Deletions`; after confirmation it
      and its record are gone.
- [ ] `manual-04.png` and the reference pair are unchanged after both runs.
