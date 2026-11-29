import path from "node:path";
import { describeError } from "src/utils";
import { prepareTest, type ManualCommandOptions } from "./lib/seed";

function commandOptions(): ManualCommandOptions {
  const repoRoot = process.cwd();
  return {
    ankiUrl: process.env["ANKI_CONNECT_URL"],
    testsManualDir: path.join(repoRoot, "tests", "manual"),
    vaultDir: path.join(repoRoot, "docs", "test-vault"),
  };
}

async function prepare(): Promise<void> {
  const report = await prepareTest(commandOptions());
  console.log(
    `Manual prepare-test: ready. ${String(report.decks)} decks, ${String(report.notes)} notes, ${String(report.vaultNotes)} vault notes, ${String(report.media)} media.`,
  );
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === "prepare-test") {
    await prepare();
    return;
  }
  console.error("usage: manual.ts prepare-test");
  process.exitCode = 2;
}

void main().catch((error: unknown) => {
  console.error(`Manual command failed: ${describeError(error)}`);
  process.exitCode = 1;
});
