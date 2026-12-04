# Manual 01 - Import in scope

Prepare: `pnpm run manual:prepare-test import`. Sync scope: `manual`.
Scenario deck: `manual::01 - Import in scope`.
Reference: `reference::01 - Reference out of scope`, in Anki only; do not
edit.

1. Run `Sync with Anki`. The review lists one note under `New in vault`; the
   reference deck is out of scope and must not appear.
2. Apply. The plugin creates `manual/01 - Import in scope/`.
3. Open the imported note and compare it with the reference in Anki.

- [ ] The vault had no `01 - Import in scope` folder under `manual/` before
      Apply.
- [ ] The note is in `manual/01 - Import in scope`.
- [ ] Its image is in `attachments/manual-01-scoped.png`.
- [ ] The image and both lists match the reference in Anki.
- [ ] The reference Anki note is unchanged.
