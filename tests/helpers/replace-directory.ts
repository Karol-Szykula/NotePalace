import { mkdir, rename, rm } from "node:fs/promises";

export type DirectoryWriter = (directory: string) => Promise<void>;

export async function replaceDirectory(
  target: string,
  write: DirectoryWriter,
): Promise<void> {
  const staging = `${target}.next`;
  await rm(staging, { force: true, recursive: true });
  await mkdir(staging, { recursive: true });
  try {
    await write(staging);
  } catch (error) {
    await rm(staging, { force: true, recursive: true });
    throw error;
  }
  await rm(target, { force: true, recursive: true });
  await rename(staging, target);
}
