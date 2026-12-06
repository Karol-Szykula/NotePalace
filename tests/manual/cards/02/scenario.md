# Manual 02 - Conflict in scope

Prepare before each action: `pnpm run manual:prepare-test conflict`. Sync
scope: `manual`. Scoped: `manual::clean`.
Reference: `reference::clean` (outside `manual`; do not edit).

The scoped and reference notes start as clean pairs and share
`manual-clean.png`; `manual/clean/attachments/manual-clean-alt.png` is
available for a different image.

1. Change the scoped note on both sides: edit the vault block and the Anki
   `Back` field yourself. Use the alt image and different list items, and make
   the two sides differ from each other.
2. Run `Sync with Anki`. The review lists one conflict; the reference does not
   appear.
3. Choose one action, apply, and check the result:

| Action | Expected |
|---|---|
| Push | Anki gets the vault side |
| Pull | the vault block gets the Anki side |
| Skip | neither side changes |

4. To test another action, run `pnpm run manual:prepare-test conflict` again
   and repeat.

- [ ] The first review shows no changes.
- [ ] My edits produce one conflict for the scoped note.
- [ ] The chosen action moves the image and both list types as described.
- [ ] The other scoped side stays as I left it.
- [ ] `reference::clean` in Anki still holds the original note.
- [ ] The reference vault note is still unchanged.
