/**
 * The sync scope: one deck name ties an Anki deck to the vault folder of the
 * same path, while everything outside them stays untouched.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { computeContentHash } from "src/services/notes/content-hash";
import { syncedCleanRecord } from "src/services/notes/lifecycle-records";
import { seedRealModels } from "./fixtures/anki-real";
import { expect, test as base, type VaultSeeder } from "./fixtures";
import type { E2eVault } from "./fixtures/vault";

const syncCommandId = "notepalace:sync-with-anki";

interface StoredSettings {
  noteLifecycle?: Record<string, unknown>;
}

function noteForm(front: string, back: string, id: number): string {
  return `\`\`\`note-form\n${JSON.stringify(
    { back, front, id, model: "Basic", tags: "math" },
    null,
    2,
  )}\n\`\`\`\n`;
}

async function addNote(
  anki: Parameters<VaultSeeder>[0],
  deckName: string,
  front: string,
  back: string,
): Promise<number> {
  const [noteId] = await anki.addNotes([
    {
      deckName,
      fields: { Back: back, Front: front },
      modelName: "Basic",
      options: { allowDuplicate: true },
    },
  ]);
  if (noteId === null || noteId === undefined) {
    throw new Error(`could not add the note ${front}`);
  }
  return noteId;
}

async function readSettings(vault: E2eVault): Promise<StoredSettings> {
  return JSON.parse(
    await readFile(
      path.join(vault.path, ".obsidian", "plugins", "notepalace", "data.json"),
      "utf8",
    ),
  ) as StoredSettings;
}

const deckOnlyTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealModels(anki);
      await anki.createDeck("Alpha");
      await anki.createDeck("Alpha::Child");
      await anki.createDeck("Beta");
      await addNote(anki, "Alpha", "Alpha front", "A");
      await addNote(anki, "Alpha::Child", "Child front", "C");
      await addNote(anki, "Beta", "Beta front", "B");
      return {
        isFormNoteIncluded: false,
        settings: { deckName: "Alpha" },
      };
    });
  },
});

deckOnlyTest(
  "given a deck name when the sync runs then only that deck and its subdeck import",
  async ({ obsidian }) => {
    // given
    const { app, step, vault } = obsidian;
    const markdown = ".md";
    const alphaFolder = "Alpha";
    const childFolder = "Child";
    const betaFolder = "Beta";

    // when
    await step("open the review", () => app.runCommand(syncCommandId));
    await expect(await app.syncDialog.categoryCount("New in vault")).toHaveText(
      "2",
    );
    await step("apply the plan", async () => {
      const apply = await app.syncDialog.apply();
      await expect(apply).toBeEnabled();
      await apply.click();
    });

    // then
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 2 changes.",
    );
    const alphaFiles = await readdir(path.join(vault.path, alphaFolder));
    const childFiles = await readdir(
      path.join(vault.path, alphaFolder, childFolder),
    );
    const betaFiles = await readdir(path.join(vault.path, betaFolder)).catch(
      () => [],
    );
    expect(alphaFiles.filter((name) => name.endsWith(markdown))).toHaveLength(
      1,
    );
    expect(childFiles.filter((name) => name.endsWith(markdown))).toHaveLength(
      1,
    );
    expect(betaFiles).toEqual([]);
  },
);

const oneNameTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealModels(anki);
      await anki.createDeck("Notes::Alpha");
      await anki.createDeck("Notes::Beta");
      await anki.createDeck("Archive::Beta");
      await addNote(anki, "Notes::Alpha", "Alpha import", "A");
      const trackedId = await addNote(anki, "Notes::Beta", "Beta tracked", "B");
      await addNote(anki, "Archive::Beta", "Archived", "C");
      const trackedPath = `Notes/Beta/Q-${String(trackedId)}.md`;
      const trackedHash = await computeContentHash(
        "Beta tracked",
        "B",
        "math",
        "Basic",
      );
      return {
        files: {
          [trackedPath]: noteForm("Beta tracked", "B", trackedId),
        },
        isFormNoteIncluded: false,
        settings: {
          deckName: "Notes",
          noteLifecycle: {
            [trackedId]: syncedCleanRecord({
              deck: "Notes::Beta",
              hash: trackedHash,
              mediaHash: "",
              mod: 100,
            }),
          },
        },
      };
    });
  },
});

oneNameTest(
  "given one deck name when the sync runs then its deck and folder mirror and the rest stays",
  async ({ obsidian }) => {
    // given
    const { app, step, vault } = obsidian;
    const betaPath = path.join(vault.path, "Notes", "Beta");
    const betaFiles = await readdir(betaPath);
    expect(betaFiles).toHaveLength(1);
    const betaFile = path.join(betaPath, betaFiles[0] ?? "");

    // when
    await step("open the review", () => app.runCommand(syncCommandId));
    await expect(await app.syncDialog.categoryCount("New in vault")).toHaveText(
      "1",
    );
    await expect(await app.syncDialog.categorySection("Deletions")).toHaveCount(
      0,
    );
    await step("apply the plan", async () => {
      const apply = await app.syncDialog.apply();
      await expect(apply).toBeEnabled();
      await apply.click();
    });

    // then
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 1 change.",
    );
    const alphaFiles = await readdir(path.join(vault.path, "Notes", "Alpha"));
    expect(alphaFiles.filter((name) => name.endsWith(".md"))).toHaveLength(1);
    expect(await readFile(betaFile, "utf8")).toContain("Beta tracked");
    const settings = await readSettings(vault);
    expect(Object.values(settings.noteLifecycle ?? {})).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ lastDeck: "Notes::Beta" }),
      ]),
    );
  },
);

const doubleFolderTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealModels(anki);
      await anki.createDeck("Languages::French");
      await addNote(anki, "Languages::French", "Bonjour", "Hello");
      return {
        isFormNoteIncluded: false,
        settings: { deckName: "Languages" },
      };
    });
  },
});

doubleFolderTest(
  "given a nested deck under its root when imported then the deck name appears once in the path",
  async ({ obsidian }) => {
    // given
    const { app, step, vault } = obsidian;

    // when
    await step("open the review", () => app.runCommand(syncCommandId));
    await step("apply the plan", async () => {
      const apply = await app.syncDialog.apply();
      await expect(apply).toBeEnabled();
      await apply.click();
    });

    // then
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 1 change.",
    );
    const files = await readdir(path.join(vault.path, "Languages", "French"));
    expect(files.filter((name) => name.endsWith(".md"))).toHaveLength(1);
  },
);

const missingDeckTest = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealModels(anki);
      return {
        isFormNoteIncluded: false,
        settings: { deckName: "Missing" },
      };
    });
  },
});

missingDeckTest(
  "given a deck Anki does not know when the dialog opens then the scan fails visibly",
  async ({ obsidian }) => {
    // given
    const { app, step } = obsidian;

    // when
    await step("open the dialog", () => app.runCommand(syncCommandId));

    // then
    await expect(await app.syncDialog.failed()).toBeVisible();
    await expect(await app.syncDialog.failed()).toContainText(
      'The Anki deck "Missing" does not exist.',
    );
    await expect(await app.syncDialog.retry()).toBeVisible();
  },
);
