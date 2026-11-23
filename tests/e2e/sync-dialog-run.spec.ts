/**
 * A run that is writing asks before it closes, and its result stays in the
 * status bar so the report reopens without planning again.
 */
import { expect, test as base, type VaultSeeder } from "./fixtures";

const syncCommandId = "notepalace:sync-with-anki";
const stopImports = 80;

function importsSeed(count: number): VaultSeeder {
  return async (anki) => {
    await anki.createDeck("Languages");
    const notes = Array.from({ length: count }, (_, index) => ({
      deckName: "Languages",
      fields: {
        Back: `Answer ${String(index)}`,
        Front: `Question ${String(index)}`,
      },
      modelName: "Basic",
      options: { allowDuplicate: true },
    }));
    await anki.addNotes(notes);
    return { isFormNoteIncluded: false };
  };
}

const stopTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(importsSeed(stopImports));
  },
});

const statusTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(importsSeed(1));
  },
});

stopTest(
  "given a run is writing when Escape is pressed then it asks before stopping",
  async ({ obsidian }) => {
    // given
    const { app, step } = obsidian;
    await step("open the review", () => app.runCommand(syncCommandId));
    const apply = await app.syncDialog.apply();
    await expect(apply).toBeEnabled();
    const dialog = await app.syncDialog.root();

    // when
    await step("apply the plan", () => apply.click());
    await expect(await app.syncDialog.applying()).toBeVisible();
    await step("press Escape", () => dialog.press("Escape"));

    // then
    await expect(await app.syncDialog.closePrompt()).toBeVisible();
    await expect(dialog).toBeVisible();

    // when
    await step("stop and close", async () => {
      await (await app.syncDialog.stopAndClose()).click();
    });

    // then
    await expect(dialog).toHaveCount(0);
    await expect(app.syncStatus).toContainText("Stopped after");
  },
);

statusTest(
  "given a finished run when the dialog closes then the status bar reopens the report",
  async ({ obsidian }) => {
    // given
    const { app, step } = obsidian;
    await step("open the review", () => app.runCommand(syncCommandId));
    const apply = await app.syncDialog.apply();
    await expect(apply).toBeEnabled();
    const dialog = await app.syncDialog.root();
    await step("apply the plan", () => apply.click());
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 1 change.",
    );

    // when
    await step("close the dialog", () => app.syncDialog.close());

    // then
    await expect(dialog).toHaveCount(0);
    await expect(app.syncStatus).toHaveText("Sync finished. 1 change.");

    // when
    await step("click the status bar", () => app.syncStatus.click());

    // then
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 1 change.",
    );
    await app.syncDialog.close();
  },
);
