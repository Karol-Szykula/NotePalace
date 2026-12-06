# Manual 03 - Mapping in scope

Prepare: `pnpm run manual:prepare-test mapping`. Sync scope: `manual`.
Scoped: `manual::mapping`.
Reference: `reference::mapping` (outside `manual`; do not edit).

The scoped note and the reference use the custom `Manual mapping` model. No
pack exists before the walk, so the scoped note starts under `Needs mapping`.

1. Run `Sync with Anki`. The review lists only the scoped note under
   `Needs mapping`; the reference is out of scope and must not appear.
2. Choose `Map fields`, map `Question` to `Front` and `Answer` to `Back`, then
   save.
3. Apply the import and open the note under `manual/mapping/`.
4. Compare the imported note with the reference in Anki.

- [ ] Only the scoped note appears under `Needs mapping`.
- [ ] The reference deck does not appear in the review.
- [ ] The imported note keeps the ordered and unordered lists.
- [ ] Its front and back match the reference note.
- [ ] The reference Anki note is unchanged.
