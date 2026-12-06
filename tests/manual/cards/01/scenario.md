# Manual 01 - Import in scope

Prepare: `pnpm run manual:prepare-test import`. Sync scope: `manual`.
Scoped: `manual::import`.
Reference: `reference::import` (outside `manual`; do not edit).

The scoped note is in Anki only and uses `manual-import.png`.

1. Run `Sync with Anki`. The review lists the scoped note under `New in vault`;
   the reference is out of scope and must not appear.
2. Apply. The plugin creates `manual/import/`.
3. Open the imported note and compare it with the reference in Anki.

- [ ] The vault had no `import` folder under `manual/` before Apply.
- [ ] The note is in `manual/import`.
- [ ] Its image is in `attachments/manual-import.png`.
- [ ] The image and both lists match the reference in Anki.
- [ ] The reference Anki note is unchanged.
