import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import {
  fixturesFrom,
  realFixturesDirectory,
  realFixturesFile,
  realMediaDirectory,
  type RealFixtures,
} from "./real-fixtures";

export async function loadRealFixtures(): Promise<RealFixtures> {
  const directory = path.join(process.cwd(), realFixturesDirectory);
  const parsed = JSON.parse(
    await readFile(path.join(directory, realFixturesFile), "utf8"),
  ) as Omit<RealFixtures, "media">;
  const media = await readdir(path.join(directory, realMediaDirectory));
  return fixturesFrom(parsed, media);
}
