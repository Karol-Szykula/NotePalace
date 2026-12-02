/**
 * Replacing a fixture directory is atomic: the target keeps its files until
 * the writer finishes, so a failed refresh cannot leave a partial directory.
 */
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { replaceDirectory } from "../../helpers/replace-directory";

const tempDirs: string[] = [];

async function tempDir(): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), "notepalace-replace-"));
  tempDirs.push(folder);
  return folder;
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((folder) => rm(folder, { force: true, recursive: true })),
  );
});

test("given a target with files when the writer fails then the target is unchanged", async () => {
  // given
  const target = await tempDir();
  const oldEntry = "old.bin";
  const oldContent = "old";
  const failure = new Error("connection dropped");
  await writeFile(path.join(target, oldEntry), oldContent);
  const writer = async (directory: string): Promise<void> => {
    await writeFile(path.join(directory, "new.bin"), "new");
    throw failure;
  };

  // when
  const replace = replaceDirectory(target, writer);

  // then
  await expect(replace).rejects.toThrow("connection dropped");
  await expect(readdir(target)).resolves.toEqual([oldEntry]);
  await expect(readFile(path.join(target, oldEntry), "utf8")).resolves.toBe(
    oldContent,
  );
});

test("given a target with files when the writer finishes then only the new files remain", async () => {
  // given
  const target = await tempDir();
  const oldEntry = "old.bin";
  const newEntry = "new.bin";
  const newContent = "new";
  await writeFile(path.join(target, oldEntry), "old");
  const writer = async (directory: string): Promise<void> => {
    await writeFile(path.join(directory, newEntry), newContent);
  };

  // when
  await replaceDirectory(target, writer);

  // then
  await expect(readdir(target)).resolves.toEqual([newEntry]);
  await expect(readFile(path.join(target, newEntry), "utf8")).resolves.toBe(
    newContent,
  );
});

test("given a missing target when the writer finishes then the directory holds the new files", async () => {
  // given
  const root = await tempDir();
  const target = path.join(root, "media");
  const entry = "new.bin";
  const writer = async (directory: string): Promise<void> => {
    await writeFile(path.join(directory, entry), "new");
  };

  // when
  await replaceDirectory(target, writer);

  // then
  await expect(readdir(target)).resolves.toEqual([entry]);
});
