/**
 * @jest-environment jsdom
 *
 * App.createConfigured__ touches DOM globals.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import {
  collectVaultScan,
  deckForPath,
  duplicateNoteIds,
  ensureFolderExists,
  extractFileNoteIndex,
  isNoteIdDuplicated,
} from "src/services/vault/vault";
import { vaultIndex } from "../../../helpers/vault-index";

describe("extractFileNoteIndex", () => {
  const noteFileName = "Note.md";
  const noteId = 1111111111111;

  test("given content with a yaml id when extracted then collects it with the file path", async () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const yamlContent = `\`\`\`note-form\nfront: Q\nid: ${noteId}\n\`\`\`\n`;

    // when
    extractFileNoteIndex(yamlContent, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [noteId]: noteFileName }));
  });

  test("given content without ids when extracted then collects nothing", async () => {
    // given
    const vaultNoteIndex = vaultIndex();

    // when
    extractFileNoteIndex("Q :: A\n", noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex());
  });

  test("given a note-form block with a quoted id when extracted then collects the id", () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const yamlContent = `\`\`\`note-form\nfront: Q\nid: "${noteId}"\n\`\`\`\n`;

    // when
    extractFileNoteIndex(yamlContent, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [noteId]: noteFileName }));
  });

  test("given a note-form block with a json id key when extracted then collects the id", () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const jsonContent = `\`\`\`note-form\n{\n"front": "Q",\n"id": ${noteId}\n}\n\`\`\`\n`;

    // when
    extractFileNoteIndex(jsonContent, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [noteId]: noteFileName }));
  });

  test("given a single-line json note-form block when extracted then collects the id", () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const oneLine = `\`\`\`note-form\n{"front":"Q","back":"A","model":"Basic","id":${noteId}}\n\`\`\`\n`;

    // when
    extractFileNoteIndex(oneLine, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [noteId]: noteFileName }));
  });

  test("given a note-form block whose id line has a trailing comment when extracted then collects the id", () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const commented = `\`\`\`note-form\nfront: Q\nid: ${noteId} # from Anki\n\`\`\`\n`;

    // when
    extractFileNoteIndex(commented, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [noteId]: noteFileName }));
  });

  test("given an id outside any note-form fence when extracted then ignores it", () => {
    // given
    const vaultNoteIndex = vaultIndex();
    const yamlOutsideFence = `id: ${noteId}\nfront: Q\n`;

    // when
    extractFileNoteIndex(yamlOutsideFence, noteFileName, vaultNoteIndex);

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex());
  });
});

describe("collectVaultScan", () => {
  const noteFileName = "Note.md";
  const noteId = 1111111111111;
  const nestedNoteFileName = "Nested/Card.md";
  const nestedNoteId = 2222222222222;

  test("given three vault files when scanned then collects ids from yaml blocks", async () => {
    // given
    const app = App.createConfigured__({
      files: {
        [noteFileName]: `\`\`\`note-form\nfront: Q\nid: ${noteId}\n\`\`\`\n`,
        "Other.md": "plain text\n",
        [nestedNoteFileName]: `\`\`\`note-form\nfront: B\nid: ${nestedNoteId}\n\`\`\`\n`,
      },
    });

    // when
    const vaultNoteIndex = (
      await collectVaultScan(app.vault as unknown as ObsidianVault, "")
    ).tracked;

    // then
    expect(vaultNoteIndex).toEqual(
      vaultIndex({
        [noteId]: noteFileName,
        [nestedNoteId]: nestedNoteFileName,
      }),
    );
  });

  test("given a block outside the root when scanned then it is absent", async () => {
    // given
    const trackedId = 3333333333333;
    const outsideId = 4444444444444;
    const trackedPath = "Languages/Tracked.md";
    const outsidePath = "Archive/Outside.md";
    const app = App.createConfigured__({
      files: {
        [trackedPath]: `\`\`\`note-form\nfront: Q\nid: ${trackedId}\n\`\`\`\n`,
        [outsidePath]: `\`\`\`note-form\nfront: A\nid: ${outsideId}\n\`\`\`\n`,
      },
    });

    // when
    const vaultNoteIndex = (
      await collectVaultScan(app.vault as unknown as ObsidianVault, "Languages")
    ).tracked;

    // then
    expect(vaultNoteIndex).toEqual(vaultIndex({ [trackedId]: trackedPath }));
  });

  test("given files inside and outside the root when scanned then the running count covers both", async () => {
    // given
    const outsideId = 4444444444444;
    const firstTrackedId = 3333333333333;
    const secondTrackedId = 5555555555555;
    const outsidePath = "Archive/Outside.md";
    const firstTrackedPath = "Languages/Tracked.md";
    const secondTrackedPath = "Languages/Second.md";
    const app = App.createConfigured__({
      files: {
        [outsidePath]: `\`\`\`note-form\nfront: A\nid: ${outsideId}\n\`\`\`\n`,
        [firstTrackedPath]: `\`\`\`note-form\nfront: Q\nid: ${firstTrackedId}\n\`\`\`\n`,
        [secondTrackedPath]: `\`\`\`note-form\nfront: B\nid: ${secondTrackedId}\n\`\`\`\n`,
      },
    });
    const reports: number[] = [];
    const vault = app.vault as unknown as ObsidianVault;

    // when
    await collectVaultScan(
      vault,
      "Languages",
      (file) => vault.cachedRead(file),
      (scanned) => reports.push(scanned),
    );

    // then
    expect(reports).toEqual([1, 2, 3]);
  });

  test("given tracked and outside-the-root blocks when both indexes are collected then each id stays in its own index", async () => {
    // given
    const trackedId = 5555555555555;
    const outsideId = 6666666666666;
    const trackedPath = "Languages/Tracked.md";
    const outsidePath = "Archive/Outside.md";
    const app = App.createConfigured__({
      files: {
        [trackedPath]: `\`\`\`note-form\nfront: Q\nid: ${trackedId}\n\`\`\`\n`,
        [outsidePath]: `\`\`\`note-form\nfront: A\nid: ${outsideId}\n\`\`\`\n`,
      },
    });

    // when
    const indexes = await collectVaultScan(
      app.vault as unknown as ObsidianVault,
      "Languages",
    );

    // then
    expect(indexes.tracked.get(trackedId)).toEqual({
      occurrences: 1,
      paths: [trackedPath],
    });
    expect(indexes.outsideRoot.get(outsideId)).toEqual({
      occurrences: 1,
      paths: [outsidePath],
    });
  });
});

describe("duplicate note ids", () => {
  function block(noteId: number): string {
    return `\`\`\`note-form\nfront: Q\nid: ${noteId}\n\`\`\`\n`;
  }

  test("given two files with the same id when scanned then the index keeps both paths and reports the id", async () => {
    // given
    const noteId = 7777777777777;
    const firstPath = "Languages/A.md";
    const secondPath = "Languages/B.md";
    const app = App.createConfigured__({
      files: {
        [firstPath]: block(noteId),
        [secondPath]: block(noteId),
      },
    });

    // when
    const index = (
      await collectVaultScan(app.vault as unknown as ObsidianVault, "")
    ).tracked;

    // then
    expect(index.get(noteId)).toEqual({
      occurrences: 2,
      paths: [firstPath, secondPath],
    });
    expect(duplicateNoteIds(index)).toEqual([
      { noteId, occurrences: 2, paths: [firstPath, secondPath] },
    ]);
    expect(isNoteIdDuplicated(index, noteId)).toBe(true);
  });

  test("given two blocks with the same id in one file when scanned then the file is invalid and the id is not indexed", async () => {
    // given
    const noteId = 8888888888888;
    const filePath = "Languages/Same.md";
    const app = App.createConfigured__({
      files: { [filePath]: `${block(noteId)}${block(noteId)}` },
    });

    // when
    const scan = await collectVaultScan(
      app.vault as unknown as ObsidianVault,
      "",
    );

    // then
    expect(scan.invalidFiles).toEqual([{ blocks: 2, path: filePath }]);
    expect(scan.invalidIndex.get(noteId)).toEqual({
      occurrences: 2,
      paths: [filePath],
    });
    expect(scan.tracked.has(noteId)).toBe(false);
    expect(duplicateNoteIds(scan.tracked)).toEqual([]);
  });

  test("given two blocks with different ids in one file when scanned then the file is invalid and neither id is indexed", async () => {
    // given
    const firstId = 8888888888888;
    const secondId = 8888888888889;
    const filePath = "Languages/Two.md";
    const app = App.createConfigured__({
      files: { [filePath]: `${block(firstId)}${block(secondId)}` },
    });

    // when
    const scan = await collectVaultScan(
      app.vault as unknown as ObsidianVault,
      "",
    );

    // then
    expect(scan.invalidFiles).toEqual([{ blocks: 2, path: filePath }]);
    expect(scan.invalidIndex.has(firstId)).toBe(true);
    expect(scan.invalidIndex.has(secondId)).toBe(true);
    expect(scan.tracked.size).toBe(0);
  });

  test("given one copy remains when scanned then it is not a duplicate", async () => {
    // given
    const noteId = 9999999999999;
    const filePath = "Languages/Only.md";
    const app = App.createConfigured__({
      files: { [filePath]: block(noteId) },
    });

    // when
    const index = (
      await collectVaultScan(app.vault as unknown as ObsidianVault, "")
    ).tracked;

    // then
    expect(duplicateNoteIds(index)).toEqual([]);
    expect(isNoteIdDuplicated(index, noteId)).toBe(false);
  });
});

describe("deckForPath", () => {
  test("given a nested vault path when resolved then uses the folders as a deck", () => {
    // given
    const filePath = "Languages/Russian/verbs-101.md";

    // when
    const deckName = deckForPath(filePath);

    // then
    expect(deckName).toBe("Languages::Russian");
  });

  test("given a file in the vault root when resolved then uses the default deck", () => {
    // given
    const filePath = "verbs-101.md";

    // when
    const deckName = deckForPath(filePath);

    // then
    expect(deckName).toBe("Default");
  });
});

describe("ensureFolderExists", () => {
  test("given a nested path when ensured then creates every level", async () => {
    // given
    const app = App.createConfigured__({ files: {} });

    // when
    await ensureFolderExists(
      app.vault as unknown as ObsidianVault,
      "Languages/attachments",
    );

    // then
    expect(
      app.vault.getAbstractFileByPath("Languages/attachments"),
    ).not.toBeNull();
  });

  test("given an existing folder when ensured then keeps it without errors", async () => {
    // given
    const app = App.createConfigured__({
      files: { "Languages/Note.md": "x\n" },
    });

    // when
    await ensureFolderExists(
      app.vault as unknown as ObsidianVault,
      "Languages",
    );

    // then
    expect(app.vault.getAbstractFileByPath("Languages")).not.toBeNull();
  });

  test("given an empty path when ensured then does nothing", async () => {
    // given
    const app = App.createConfigured__({ files: {} });

    // when
    await ensureFolderExists(app.vault as unknown as ObsidianVault, "");

    // then
    expect(app.vault.getAbstractFileByPath("")).toBeNull();
  });
});
