import path from "node:path";
import { describeError } from "src/utils";
import { ManualUsageError } from "./lib/fixtures";
import { prepareTest, type ManualCommandOptions } from "./lib/seed";

function commandOptions(): ManualCommandOptions {
  const repoRoot = process.cwd();
  return {
    testsManualDir: path.join(repoRoot, "tests", "manual"),
    vaultDir: path.join(repoRoot, "docs", "test-vault"),
  };
}

async function prepare(selector?: string): Promise<void> {
  const report = await prepareTest(commandOptions(), selector);
  console.log(
    `Manual prepare-test: ready (${report.scenarios.join(", ")}). ${String(report.decks)} decks, ${String(report.notes)} notes, ${String(report.vaultNotes)} vault notes, ${String(report.media)} media.`,
  );
}

async function main(): Promise<void> {
  const command = process.argv[2];
  const selector = process.argv[3];
  if (command === "prepare-test") {
    await prepare(selector);
    return;
  }
  console.error("usage: manual.ts prepare-test [scenario]");
  process.exitCode = 2;
}

void main().catch((error: unknown) => {
  console.error(`Manual command failed: ${describeError(error)}`);
  process.exitCode = error instanceof ManualUsageError ? 2 : 1;
});
