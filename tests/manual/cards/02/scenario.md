# Manual 02 - Conflict in scope

Prepare before each action: `pnpm run manual:prepare-test conflict`. Sync
scope: `manual`. Scenario deck: `manual::02 - Conflict in scope`.
Reference: `reference::02 - Reference out of scope`; do not edit.

The prepared note is identical in the vault and in Anki and is enrolled, so the
first sync shows no changes.

1. Change the scoped note on both sides: edit the vault block and the Anki
   `Back` field yourself. Use a different image and different list items, and
   make the two sides differ from each other. The attachments contain
   `manual-02-alt.png` if you need another image.
2. Run `Sync with Anki`. The review lists one conflict; the reference does not
   appear.
3. Choose one action, apply, and check the result:

| Action | Expected |
|---|---|
| Push | Anki gets the vault side |
| Pull | the vault block gets the Anki side |
| Skip | neither side changes |

4. To test another action, run `pnpm run manual:prepare-test conflict` and
   repeat.

- [ ] The first review shows no changes.
- [ ] My edits produce one conflict for the scoped note.
- [ ] The chosen action moves the image and both list types as described.
- [ ] The other scoped side stays as I left it.
- [ ] `reference::02 - Reference out of scope` in Anki still holds the original note.
- [ ] The reference vault note is still unchanged.
