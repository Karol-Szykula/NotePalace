/**
 * The save path against the captured fixtures: Save writes every listed model
 * whose mapping is complete - hand-chosen or auto-found - re-plans, and the
 * review names only the models that still block.
 */
import { seedRealNotes } from "./fixtures/anki-real";
import { readPacks } from "./fixtures/vault";
import { expect, test } from "./fixtures";

const syncCommandId = "notepalace:sync-with-anki";

const autoPacks = {
  Luka: { Back: "Back", Front: "Front" },
  "normal-ccna": { Back: "Back", Front: "Front" },
};

test("given the real fixtures are seeded when every field of the blocked model is mapped and saved then the packs land and no blocker remains", async ({
  anki,
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  await step("seed the real fixtures", () => seedRealNotes(anki));
  await step("open the dialog", () => app.runCommand(syncCommandId));

  // when
  await step("map every field of the model and save", async () => {
    await (await app.syncDialog.mapFields()).click();
    await (
      await app.syncDialog.targetFor("Basic+tag-on-front", "Przód")
    ).selectOption("Front");
    await (
      await app.syncDialog.targetFor("Basic+tag-on-front", "Tył")
    ).selectOption("Back");
    await (await app.syncDialog.save()).click();
  });

  // then
  await step("the review drops every blocker", async () => {
    await expect(
      await app.syncDialog.categorySection("New in vault"),
    ).toBeVisible();
    await expect(await app.syncDialog.categoryCount("New in vault")).toHaveText(
      "8",
    );
    await expect(
      await app.syncDialog.categorySection("Needs mapping"),
    ).toHaveCount(0);
  });
  await step("every complete mapping wrote its pack", async () => {
    expect(await readPacks(vault)).toEqual({
      ...autoPacks,
      "Basic+tag-on-front": { Przód: "Front", Tył: "Back" },
    });
  });
});

test("given the reader maps only one field when saving then the auto-mapped models are written and the model stays blocked", async ({
  anki,
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;
  await step("seed the real fixtures", () => seedRealNotes(anki));
  await step("open the dialog", () => app.runCommand(syncCommandId));

  // when
  await step("map one field of the model and save", async () => {
    await (await app.syncDialog.mapFields()).click();
    await (
      await app.syncDialog.targetFor("Basic+tag-on-front", "Przód")
    ).selectOption("Front");
    await (await app.syncDialog.save()).click();
  });

  // then
  await step("the review keeps the incomplete model alone", async () => {
    await expect(
      await app.syncDialog.blockedGroup("Basic+tag-on-front"),
    ).toBeVisible();
    await expect(await app.syncDialog.blockedGroup("Luka")).toHaveCount(0);
    await expect(await app.syncDialog.blockedGroup("normal-ccna")).toHaveCount(
      0,
    );
    await expect(
      await app.syncDialog.categoryCount("Needs mapping"),
    ).toHaveText("4");
    await expect(await app.syncDialog.categoryCount("New in vault")).toHaveText(
      "4",
    );
  });
  await step("the incomplete mapping wrote nothing", async () => {
    expect(await readPacks(vault)).toEqual(autoPacks);
  });
});
