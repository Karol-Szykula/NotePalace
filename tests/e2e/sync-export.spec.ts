/**
 * A vault-only block is exported to Anki with its lists and image, the block
 * gets the id, and the next sync sees the note as clean.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { seedRealModels } from "./fixtures/anki-real";
import { expect, test as base, type VaultSeeder } from "./fixtures";
import type { E2eVault } from "./fixtures/vault";

const syncCommandId = "notepalace:sync-with-anki";

const exportFront = "Which two list types survive an export?";
const exportBack = [
  "1. Ordered lists keep their numbers.",
  "2. Unordered lists keep their bullets.",
  "",
  "- The first field becomes the front.",
  "- The second field becomes the back.",
].join("\n");
const referenceFront = "Which block stays in the vault?";
const referenceBack = "The reference outside the scope.";
const imageName = "export.png";
const exportPath = "manual/export/Exported-question.md";
const referencePath = "reference/Exported-reference.md";
const imagePath = `manual/export/attachments/${imageName}`;

interface StoredSettings {
  noteLifecycle?: Record<
    string,
    {
      lastDeck?: string;
      lastHash?: string;
      lastMediaHash?: string;
    }
  >;
}

function exportNoteForm(front: string, back: string, tags: string): string {
  return `\`\`\`note-form\n${JSON.stringify(
    { back, front, model: "Basic", tags },
    null,
    2,
  )}\n\`\`\`\n`;
}

async function readSettings(vault: E2eVault): Promise<StoredSettings> {
  return JSON.parse(
    await readFile(
      path.join(vault.path, ".obsidian", "plugins", "notepalace", "data.json"),
      "utf8",
    ),
  ) as StoredSettings;
}

const test = base.extend<{ vaultSeed: VaultSeeder }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright hands every fixture the fixture object, used or not.
  vaultSeed: async ({}, use) => {
    await use(async (anki) => {
      await seedRealModels(anki);
      const image = await readFile(
        path.join(process.cwd(), "tests", "manual", "media", "scenario-01.png"),
      );
      return {
        binaryFiles: { [imagePath]: image.toString("base64") },
        files: {
          [exportPath]: exportNoteForm(
            exportFront,
            `${exportBack}\n\n![[${imageName}]]`,
            "manual export",
          ),
          [referencePath]: exportNoteForm(
            referenceFront,
            referenceBack,
            "manual reference",
          ),
        },
        isFormNoteIncluded: false,
        settings: { deckName: "manual" },
      };
    });
  },
});

test("given a vault-only block with media when the sync is applied then Anki gets the note and the block its id", async ({
  anki,
  obsidian,
}) => {
  // given
  const { app, step, vault } = obsidian;

  await step("Anki starts with only the default deck", async () => {
    expect(await anki.deckNames()).toEqual(["Default"]);
    expect(await anki.mediaFileNames("*")).toEqual([]);
  });

  // when
  await step("open the review", () => app.runCommand(syncCommandId));

  // then
  await step("the review lists the export under New in Anki", async () => {
    await expect(await app.syncDialog.categoryCount("New in Anki")).toHaveText(
      "1",
    );
    const rows = await app.syncDialog.rowsIn("New in Anki");
    await expect(rows).toHaveCount(1);
    await expect(await app.syncDialog.rowTitle(rows.first())).toContainText(
      exportFront,
    );
    await expect(
      await app.syncDialog.categorySection("Needs mapping"),
    ).toHaveCount(0);
  });

  // when
  await step("apply the plan", async () => {
    const apply = await app.syncDialog.apply();
    await expect(apply).toBeEnabled();
    await apply.click();
  });

  // then
  await step("the report names the export", async () => {
    await expect(await app.syncDialog.resultLine()).toHaveText(
      "Sync finished. 1 change.",
    );
    const group = "New in Anki 1";
    await expect(await app.syncDialog.reportNotesIn(group)).toHaveCount(1);
    await expect(await app.syncDialog.reportNotesIn(group)).toContainText(
      exportFront,
    );
  });

  // then
  await step("Anki has the note, its lists and its image", async () => {
    const decks = await anki.deckNames();
    expect(decks).toEqual(expect.arrayContaining(["manual", "manual::export"]));
    const noteIds = await anki.findNotes('deck:"manual::export"');
    expect(noteIds).toHaveLength(1);
    const noteId = noteIds[0];
    if (noteId === undefined) {
      throw new Error("the exported note is missing");
    }
    const [note] = await anki.notesInfo([noteId]);
    if (note === undefined) {
      throw new Error("the exported note has no info");
    }
    const front = note.fields["Front"]?.value ?? "";
    const back = note.fields["Back"]?.value ?? "";
    expect(note.modelName).toBe("Basic");
    expect(front).toContain(exportFront);
    expect(back).toContain("<ol>");
    expect(back).toContain("<ul>");
    expect(back).toContain("<li>Ordered lists keep their numbers.</li>");
    expect(back).toContain("<li>The first field becomes the front.</li>");
    expect(back).toContain(`<img src="${imageName}">`);
    expect([...note.tags].sort()).toEqual(["export", "manual"]);
    expect(await anki.mediaFileNames("*export*")).toContain(imageName);
    expect(await anki.retrieveMediaFile(imageName)).not.toBe(false);
  });

  // then
  await step("the block and the ledger carry the new id", async () => {
    const noteIds = await anki.findNotes('deck:"manual::export"');
    const noteId = noteIds[0];
    if (noteId === undefined) {
      throw new Error("the exported note is missing");
    }
    expect(await readFile(path.join(vault.path, exportPath), "utf8")).toContain(
      String(noteId),
    );
    const settings = await readSettings(vault);
    const record = settings.noteLifecycle?.[String(noteId)];
    expect(record).toMatchObject({ lastDeck: "manual::export" });
    expect(record?.lastHash).toMatch(/^[0-9a-f]{64}$/);
    expect(record?.lastMediaHash).toMatch(/^[0-9a-f]{64}$/);
  });

  // then
  await step("the reference stays in the vault", async () => {
    expect(await readFile(path.join(vault.path, referencePath), "utf8")).toBe(
      exportNoteForm(referenceFront, referenceBack, "manual reference"),
    );
    expect(await anki.findNotes('deck:"reference"')).toEqual([]);
    expect(await anki.deckNames()).not.toContain("reference");
  });

  // then
  await step("a second sync is clean", async () => {
    await app.syncDialog.close();
    await app.runCommand(syncCommandId);
    await expect(await app.syncDialog.categoryCount("Up to date")).toHaveText(
      "1",
    );
    await expect(
      await app.syncDialog.categorySection("New in Anki"),
    ).toHaveCount(0);
    expect(await anki.findNotes('deck:"manual::export"')).toHaveLength(1);
  });
});
