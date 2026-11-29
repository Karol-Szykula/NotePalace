# Manual 01 - Import in scope

## Setup

1. If the vault has not been prepared in this session, run
   `pnpm run manual:prepare-test` with Anki and AnkiConnect running.
2. Open the test vault in Obsidian and trust the plugin.
3. Confirm `Vault root folder` is `manual` and `Anki deck` is
   `Manual 01 - Import in scope`.

## Gherkin

```gherkin
Feature: Manual 01 - Import in scope with a reference twin
  Scenario: Import a rich note while the reference stays unchanged
    Given the vault root folder is "manual"
    And the Anki deck "Manual 01 - Import in scope" is selected
    And that deck holds a note with an image, an ordered list and an unordered list
    And the reference deck "Manual 01 - Reference out of scope" holds an identical note and vault block
    When I run Sync with Anki and apply the plan
    Then the review lists the note under "New in vault"
    And the note file appears in "manual/Manual 01 - Import in scope"
    And the imported note renders the same image, ordered list and unordered list as the reference
    And the reference vault note and Anki note are unchanged
```

## Steps

1. Run `Sync with Anki`.
2. The review must show one note under `New in vault`. The reference deck is
   outside the selected deck and must not appear.
3. Apply the plan.
4. Open the imported note in `manual/Manual 01 - Import in scope`.
5. Compare it with `manual/Manual 01 - Reference out of scope`.

## Expected result

- The imported note is in `manual/Manual 01 - Import in scope`.
- Its image is in
  `manual/Manual 01 - Import in scope/attachments/manual-01-scoped.png`.
- The image, the ordered list and the unordered list render like the reference.
- The reference vault note and the reference Anki note are unchanged.
- No reference note appears in the review.

## Comparison checklist

- [ ] The imported note and the reference show the same image bytes.
- [ ] The ordered list has the same items and order.
- [ ] The unordered list has the same items.
- [ ] The imported note has its media under its own attachments folder.
- [ ] `Manual 01 - Reference out of scope` in Anki still holds the reference note.
- [ ] The reference vault note is still unchanged.
