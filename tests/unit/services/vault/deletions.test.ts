/**
 * @jest-environment jsdom
 *
 * Contract: watching the vault records when a tracked note's block disappears
 * (file deleted or block removed from a living file) so Sync can later decide
 * between resurrecting and forgetting it.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import { TFile } from "obsidian";
import type { Vault as ObsidianVault } from "obsidian";
import { watchNoteDeletions } from "src/services/vault/deletions";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import type { ISettings } from "src/conf/settings";
import { createSettings } from "../../../helpers/settings";
import { required } from "../../../helpers/required";

function noteBlock(front: string, id: number | null): string {
  const lines = [
    "```note-form",
    "{",
    `"front": "${front}",`,
    '"back": "A",',
    `"tags": ""${id === null ? "" : ","}`,
  ];
  if (id !== null) {
    lines.push(`"id": ${id}`);
  }
  lines.push("}", "```");
  return lines.join("\n");
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let settle: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: settle };
}

interface Watched {
  readonly save: jest.Mock;
  readonly settings: ISettings;
  readonly vault: ObsidianVault;
}

async function watchWith(
  files: Record<string, string>,
  noteIds: number[],
  rootFolder = "",
): Promise<Watched> {
  const app = App.createConfigured__({ files });
  const vault = app.vault as unknown as ObsidianVault;
  const noteLifecycle: ISettings["noteLifecycle"] = {};
  for (const noteId of noteIds) {
    noteLifecycle[noteId] = syncedCleanRecord({
      deck: "",
      hash: "hash",
      mediaHash: "",
      mod: 100,
      updatedAt: 0,
    });
  }
  const settings = createSettings({ noteLifecycle, rootFolder });
  const save = jest.fn();
  const watch = watchNoteDeletions(vault, settings, save);
  await watch.prime();
  return { save, settings, vault };
}

function fileAt(vault: ObsidianVault, path: string): TFile {
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    throw new Error(`No file at ${path}`);
  }
  return file;
}

describe("watchNoteDeletions", () => {
  test("given a tracked note in a file when the file is deleted then its record is marked deleted", async () => {
    // given
    const path = "Languages/Q-101.md";
    const files = { [path]: `${noteBlock("Q", 101)}\n` };
    const { save, settings, vault } = await watchWith(files, [101]);

    // when
    await vault.delete(fileAt(vault, path));

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeGreaterThan(0);
    expect(save).toHaveBeenCalled();
  });

  test("given a tracked block removed from a living file when the file is modified then its record is marked deleted", async () => {
    // given
    const path = "Languages/Q-101.md";
    const files = { [path]: `${noteBlock("Q", 101)}\n` };
    const { settings, vault } = await watchWith(files, [101]);

    // when
    await vault.modify(fileAt(vault, path), "no block here\n");
    await flush();

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeGreaterThan(0);
  });

  test("given a tracked block still present when the file is modified then nothing is marked deleted", async () => {
    // given
    const path = "Languages/Q-101.md";
    const files = { [path]: `${noteBlock("Q", 101)}\n` };
    const { settings, vault } = await watchWith(files, [101]);

    // when
    await vault.modify(fileAt(vault, path), `${noteBlock("Q edited", 101)}\n`);
    await flush();

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeUndefined();
  });

  test("given a record already marked deleted when its file is deleted again then the first timestamp is kept", async () => {
    // given
    const path = "Languages/Q-101.md";
    const files = { [path]: `${noteBlock("Q", 101)}\n` };
    const { save, settings, vault } = await watchWith(files, [101]);
    settings.noteLifecycle[101] = {
      ...required(settings.noteLifecycle[101]),
      deletedAt: 50,
    };

    // when
    await vault.delete(fileAt(vault, path));

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBe(50);
    expect(save).not.toHaveBeenCalled();
  });

  test("given the same id in two files when one file is deleted then no record is marked deleted", async () => {
    // given
    const firstPath = "Languages/A-101.md";
    const secondPath = "Languages/B-101.md";
    const files = {
      [firstPath]: `${noteBlock("A", 101)}\n`,
      [secondPath]: `${noteBlock("B", 101)}\n`,
    };
    const { save, settings, vault } = await watchWith(files, [101]);

    // when
    await vault.delete(fileAt(vault, firstPath));

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeUndefined();
    expect(save).not.toHaveBeenCalled();
  });

  test("given the same id in two files when the last file is deleted then the record is marked deleted", async () => {
    // given
    const firstPath = "Languages/A-101.md";
    const secondPath = "Languages/B-101.md";
    const files = {
      [firstPath]: `${noteBlock("A", 101)}\n`,
      [secondPath]: `${noteBlock("B", 101)}\n`,
    };
    const { save, settings, vault } = await watchWith(files, [101]);

    // when
    await vault.delete(fileAt(vault, firstPath));
    await vault.delete(fileAt(vault, secondPath));

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeGreaterThan(0);
    expect(save).toHaveBeenCalled();
  });

  test("given a file holding two blocks when one block is removed then the remaining note is not marked deleted", async () => {
    // given
    const path = "Languages/Shared-101.md";
    const twoBlocks = `${noteBlock("A", 101)}\n${noteBlock("B", 102)}\n`;
    const files = { [path]: twoBlocks };
    const { save, settings, vault } = await watchWith(files, [101]);

    // when
    await vault.modify(fileAt(vault, path), `${noteBlock("A", 101)}\n`);
    await flush();

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeUndefined();
    expect(save).not.toHaveBeenCalled();
  });

  test("given a file created outside the root when it is deleted then no record is marked deleted", async () => {
    // given
    const path = "Archive/Q-101.md";
    const { save, settings, vault } = await watchWith({}, [101], "Languages");

    // when
    const file = await vault.create(path, `${noteBlock("Q", 101)}\n`);
    await flush();
    await vault.delete(file);

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeUndefined();
    expect(save).not.toHaveBeenCalled();
  });

  test("given a created file deleted before its read resolves when the last remaining copy is deleted then the record is marked deleted", async () => {
    // given
    const firstPath = "Languages/A-101.md";
    const secondPath = "Languages/B-101.md";
    const content = `${noteBlock("A", 101)}\n`;
    const { save, settings, vault } = await watchWith({}, [101]);
    const pending = deferred<string>();
    jest.spyOn(vault, "cachedRead").mockReturnValueOnce(pending.promise);
    const first = await vault.create(firstPath, content);

    // when
    await vault.delete(first);
    pending.resolve(content);
    await flush();
    const second = await vault.create(secondPath, content);
    await flush();
    await vault.delete(second);

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeGreaterThan(0);
    expect(save).toHaveBeenCalled();
  });

  test("given a disposed watch when a file is deleted then nothing is marked deleted", async () => {
    // given
    const path = "Languages/Q-101.md";
    const files = { [path]: `${noteBlock("Q", 101)}\n` };
    const app = App.createConfigured__({ files });
    const vault = app.vault as unknown as ObsidianVault;
    const settings = createSettings({
      noteLifecycle: {
        101: syncedCleanRecord({
          deck: "",
          hash: "hash",
          mediaHash: "",
          mod: 100,
          updatedAt: 0,
        }),
      },
    });
    const watch = watchNoteDeletions(vault, settings, jest.fn());
    await watch.prime();
    watch.dispose();

    // when
    await vault.delete(fileAt(vault, path));

    // then
    expect(settings.noteLifecycle[101]?.deletedAt).toBeUndefined();
  });
});
