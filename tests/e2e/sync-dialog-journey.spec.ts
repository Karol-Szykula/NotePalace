/**
 * The real sync flow: one run from the ribbon through mapping, save, apply,
 * report and the status bar, against the captured Anki fixtures.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { seedRealNotes } from "./fixtures/anki-real";
import { readPacks } from "./fixtures/vault";
import { expect, test as base, type VaultSeeder } from "./fixtures";

const syncRibbon = "Sync with Anki";
const importedNotes = 8;
const modelName = "Basic+tag-on-front";
const expectedPacks = {
  "Basic+tag-on-front": { Przód: "Front", Tył: "Back" },
  Luka: { Back: "Back", Front: "Front" },
  "normal-ccna": { Back: "Back", Front: "Front" },
};

const test = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealNotes(anki);
      return { isFormNoteIncluded: false };
    });
  },
});

test("given the captured fixtures when the reader runs the whole flow then the report and the vault hold every import", async ({
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const frontField = "Przód";
  const backField = "Tył";
  const frontTarget = "Front";
  const backTarget = "Back";
  const newInVault = "New in vault";
  const needsMapping = "Needs mapping";
  const deckFolder = "test";
  const markdownExtension = ".md";
  const firstReportTitle = "timer - wybranie trybu pracy";
  const secondReportTitle =
    "What are the key compinents of a Disaster Recovery Plan?";

  // when
  await step("open the dialog from the ribbon", () =>
    app.clickRibbon(syncRibbon),
  );

  // then
  await step("the review names the blockers", async () => {
    await expect(await app.syncDialog.mapFields()).toBeVisible();
    await expect(
      await app.syncDialog.categorySection(needsMapping),
    ).toBeVisible();
  });

  // when
  await step("map the blocked model and save", async () => {
    await (await app.syncDialog.mapFields()).click();
    await (
      await app.syncDialog.targetFor(modelName, frontField)
    ).selectOption(frontTarget);
    await (
      await app.syncDialog.targetFor(modelName, backField)
    ).selectOption(backTarget);
    await (await app.syncDialog.save()).click();
  });

  // then
  await step("the review keeps only the imports", async () => {
    await expect(
      await app.syncDialog.categorySection(needsMapping),
    ).toHaveCount(0);
    await expect(await app.syncDialog.categoryCount(newInVault)).toHaveText(
      String(importedNotes),
    );
  });

  // when
  await step("apply the plan", async () => {
    const apply = await app.syncDialog.apply();
    await expect(apply).toBeEnabled();
    await apply.click();
  });

  // then
  const result = `Sync finished. ${String(importedNotes)} changes.`;
  const reportTitle = `New in vault ${String(importedNotes)}`;
  await step("the report names every import", async () => {
    await expect(await app.syncDialog.resultLine()).toHaveText(result);
    const group = await app.syncDialog.reportGroup(reportTitle);
    await expect(group).toContainText(firstReportTitle);
    await expect(group).toContainText(secondReportTitle);
    await expect(await app.syncDialog.reportNotesIn(reportTitle)).toHaveCount(
      importedNotes,
    );
  });

  // when
  const dialog = await app.syncDialog.root();
  await step("close the dialog", () => app.syncDialog.close());

  // then
  await expect(dialog).toHaveCount(0);
  await expect(app.syncStatus).toHaveText(result);

  // when
  await step("reopen the report from the status bar", () =>
    app.syncStatus.click(),
  );

  // then
  await step("the report comes back without planning", async () => {
    await expect(await app.syncDialog.resultLine()).toHaveText(result);
    await expect(await app.syncDialog.reportNotesIn(reportTitle)).toHaveCount(
      importedNotes,
    );
  });
  await app.syncDialog.close();

  // then
  await step("the vault holds the imported notes", async () => {
    const files = await readdir(path.join(vault.path, deckFolder));
    expect(
      files.filter((name) => name.endsWith(markdownExtension)),
    ).toHaveLength(importedNotes);
  });
  await step("the mapping wrote its packs", async () => {
    expect(await readPacks(vault)).toEqual(expectedPacks);
  });
});
