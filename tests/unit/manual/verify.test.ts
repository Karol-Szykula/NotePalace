/**
 * The preparation verifier must reject a scenario card that the sync would
 * mistake for a note.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ManualFixtures } from "../../manual/lib/fixtures";
import { verifyPrepared } from "../../manual/lib/verify";

const tempDirs: string[] = [];

async function tempDir(prefix: string): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(folder);
  return folder;
}

async function writeEntry(
  root: string,
  relative: string,
  content: string,
): Promise<void> {
  const target = path.join(root, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((folder) => rm(folder, { force: true, recursive: true })),
  );
});

test("given a card with a note-form fence when verifying then it is rejected", async () => {
  // given
  const testsManualDir = await tempDir("notepalace-cards-");
  const vaultDir = await tempDir("notepalace-vault-");
  const fixtures: ManualFixtures = {
    deckName: "manual",
    media: [],
    models: [],
    scenarios: [{ id: "01", seed: "01", slug: "import" }],
    seeds: [
      {
        id: "01",
        notes: [],
        reference: { deck: "reference::01 - Reference out of scope" },
        scoped: { deck: "manual::01 - Import in scope" },
      },
    ],
    version: 5,
  };
  const readme = "# Manual vault\n";
  const card = "# Scenario\n\n```note-form\n{}\n```\n";
  await writeEntry(testsManualDir, "README.md", readme);
  await writeEntry(testsManualDir, "cards/01/scenario.md", card);
  await writeEntry(vaultDir, "manual/README.md", readme);
  await writeEntry(vaultDir, "manual/01-import.md", card);
  await writeEntry(
    vaultDir,
    ".obsidian/plugins/notepalace/data.json",
    JSON.stringify({
      deckName: "manual",
      noteLifecycle: {},
    }),
  );

  // when
  const problems = await verifyPrepared({
    fixtures,
    ids: new Map(),
    records: {},
    testsManualDir,
    vaultDir,
  });

  // then
  expect(problems).toContain(
    "card manual/01-import.md must not contain a note-form fence",
  );
});
