# Manual 06 - Export to an empty Anki

Prepare: `pnpm run manual:prepare-test export` (run `pnpm run build` first).
Sync scope: `manual`.
Scoped: `manual::export` (does not exist in Anki before Apply).
Reference: `reference::export` (outside `manual`; do not edit).

Anki starts with only `Default`; there is no `manual` or `reference` deck, and
no `manual-export.png` in Anki media. The scoped block and the reference have
no id, use `Basic`, both list types and the same image.

1. Before Apply, check Anki has only `Default`; no `manual` or `manual::export`;
   `manual-export.png` is not in Anki media yet.
2. Run `Sync with Anki`. The review lists only the scoped note under
   `New in Anki`; the reference and `Notes outside the root` must not appear;
   there is no `Needs mapping`.
3. Apply. The export creates `manual` and `manual::export`; the note uses
   `Basic` and gets `manual-export.png`.
4. Check the scoped block has an id and the ledger has the record; the
   reference block is unchanged and still has no id; `Default` stays empty.
5. Run `Sync with Anki` again. The review says `Up to date`; Anki still has one
   note.

- [ ] Before Apply Anki has only `Default`; no `manual`, `manual::export` or
      `manual-export.png`.
- [ ] The review lists only the scoped note under `New in Anki`.
- [ ] Apply creates `manual` and `manual::export`; the note is in
      `manual::export`.
- [ ] The note keeps both list types, uses `Basic`, and shows
      `manual-export.png`.
- [ ] The ordered and unordered lists have separate items and a gap between
      them.
- [ ] The scoped block has an id and the ledger has the record.
- [ ] The reference block is unchanged and has no id; no reference note is in
      Anki; `Default` stays empty.
- [ ] A second sync is `Up to date`; Anki still has one note.
