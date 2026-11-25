/**
 * The review names the conflicts the planner carries: one captured note per
 * model gets a green "konflikt" on both sides and a stale ledger baseline.
 */
import { readdir } from "node:fs/promises";
import { seedColoredConflicts } from "./fixtures/conflicts";
import { expect, test as base, type VaultSeeder } from "./fixtures";

const syncCommandId = "notepalace:sync-with-anki";

const test = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(seedColoredConflicts);
  },
});

test("given four notes changed on both sides when the sync command runs then the review lists four conflicts", async ({
  anki,
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  const expectedConflicts = 4;
  const conflictMark = "konflikt";
  const expectedDecks = ["Default"];
  const expectedNotes = [
    "konflikt-Basic-tag-on-front.md",
    "konflikt-Basic.md",
    "konflikt-Luka.md",
    "konflikt-normal-ccna.md",
  ].sort();
  await step("Anki holds only the default deck", async () => {
    const deckNames = await anki.deckNames();
    expect(deckNames).toEqual(expectedDecks);
  });
  await step("the vault holds only the conflict notes", async () => {
    const entries = await readdir(vault.path, { withFileTypes: true });
    const notes = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => entry.name)
      .sort();
    expect(notes).toEqual(expectedNotes);
    expect(entries.some((entry) => entry.name === "test")).toBe(false);
  });

  // when
  await step("run the sync command", () => app.runCommand(syncCommandId));

  // then
  await step("the review names every conflict", async () => {
    await expect(
      await app.syncDialog.categorySection("Conflicts"),
    ).toBeVisible();
    await expect(await app.syncDialog.categoryCount("Conflicts")).toHaveText(
      String(expectedConflicts),
    );
    const rows = await app.syncDialog.rowsIn("Conflicts");
    await expect(rows).toHaveCount(expectedConflicts);
    for (const row of await rows.all()) {
      await expect(await app.syncDialog.rowTitle(row)).toContainText(
        conflictMark,
      );
    }
  });
  await step("the review carries no other sections", async () => {
    await expect(
      await app.syncDialog.categorySection("Needs mapping"),
    ).toHaveCount(0);
    await expect(
      await app.syncDialog.categorySection("New in vault"),
    ).toHaveCount(0);
  });
});

test("given a conflict row when the user expands it then the details name the other side", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const expectedPath = "konflikt-Basic.md";
  const expectedRationale = "Edited in both: a sync asks which side wins.";
  const rowTitle = "Disaster Recovery";
  await step("open the review", () => app.runCommand(syncCommandId));
  const row = await app.syncDialog.rowWithTitle("Conflicts", rowTitle);

  // when
  await step("expand the conflict", async () => {
    await (await app.syncDialog.rowTrigger(row)).click();
  });

  // then
  await step("the details name the vault side and the reason", async () => {
    const details = await app.syncDialog.rowDetails(row);
    await expect(details).toBeVisible();
    await expect(details).toContainText(expectedPath);
    await expect(details).toContainText(expectedRationale);
  });
});

test("given a conflict row when the user picks a side then only that row keeps the choice", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  const chosenTitle = "Disaster Recovery";
  const otherTitle = "timer - wybranie trybu pracy";
  await step("open the review", () => app.runCommand(syncCommandId));
  const chosenRow = await app.syncDialog.rowWithTitle("Conflicts", chosenTitle);
  const otherRow = await app.syncDialog.rowWithTitle("Conflicts", otherTitle);

  // when
  await step("pick Push on the conflict", async () => {
    await (await app.syncDialog.choice(chosenRow, "Push")).check();
  });

  // then
  await step("only that row keeps the choice", async () => {
    await expect(await app.syncDialog.choice(chosenRow, "Push")).toBeChecked();
    await expect(
      await app.syncDialog.choice(otherRow, "Push"),
    ).not.toBeChecked();
    await expect(
      await app.syncDialog.choice(otherRow, "Pull"),
    ).not.toBeChecked();
    await expect(
      await app.syncDialog.choice(otherRow, "Skip"),
    ).not.toBeChecked();
  });
});

test("given every conflict is skipped when Apply is pressed then the dialog finishes without writing", async ({
  obsidian,
}) => {
  // given
  const { app, step } = obsidian;
  await step("open the review", () => app.runCommand(syncCommandId));
  const rows = await app.syncDialog.rowsIn("Conflicts");
  const apply = await app.syncDialog.apply();
  await expect(apply).toBeDisabled();

  // when
  await step("skip every conflict", async () => {
    for (const row of await rows.all()) {
      await (await app.syncDialog.choice(row, "Skip")).check();
    }
    await expect(apply).toBeEnabled();
    await apply.click();
  });

  // then
  await expect(await app.syncDialog.resultLine()).toHaveText(
    "Sync finished. 0 changes.",
  );
});
