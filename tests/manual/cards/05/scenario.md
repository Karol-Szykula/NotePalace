# Manual 05 - No-op in scope

Prepare: `pnpm run manual:prepare-test noop`. Sync scope: `manual`.
Scoped: `manual::clean`.
Reference: `reference::clean` (outside `manual`; do not edit). Both start as
clean pairs and share `manual-clean.png`.

1. Run `Sync with Anki`.
2. The review shows no changes: no conflicts, no new notes, no deletions. The
   scoped note may sit under `Up to date`; the reference must not appear.
3. Apply. The result reports no changes.

- [ ] The review shows no changes.
- [ ] The reference does not appear.
- [ ] The scoped note and the reference still match each other.
- [ ] Both notes keep the same front, back, both list types and image.
- [ ] `manual-clean.png` is unchanged in both folders.
