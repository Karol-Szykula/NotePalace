import path from "node:path";
import { describeError } from "src/utils";
import { checkManual } from "./lib/check";
import { resetManual, seedManual, type ManualCommandOptions } from "./lib/seed";

function commandOptions(): ManualCommandOptions {
  const repoRoot = process.cwd();
  const vault = process.env["MANUAL_VAULT"];
  return {
    ankiUrl: process.env["ANKI_CONNECT_URL"],
    testsManualDir: path.join(repoRoot, "tests", "manual"),
    vaultDir:
      vault === undefined
        ? path.join(repoRoot, "docs", "test-vault")
        : path.resolve(repoRoot, vault),
  };
}

async function seed(): Promise<void> {
  const report = await seedManual(commandOptions());
  console.log(
    `Manual seed: ${String(report.decks)} decks, ${String(report.notes)} notes, ${String(report.vaultNotes)} vault notes, ${String(report.records)} records, ${String(report.media)} media.`,
  );
}

async function reset(): Promise<void> {
  const report = await resetManual(commandOptions());
  console.log(
    `Manual reset: ${String(report.decks)} decks, ${String(report.notes)} notes, ${String(report.vaultNotes)} vault notes, ${String(report.records)} records, ${String(report.media)} media.`,
  );
}

async function check(): Promise<void> {
  const report = await checkManual(commandOptions());
  if (report.problems.length > 0) {
    for (const problem of report.problems) {
      console.error(`- ${problem}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(
    `Manual check: ${String(report.scenarios)} scenarios, ${String(report.decks)} decks, ${String(report.notes)} notes, OK.`,
  );
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === "seed") {
    await seed();
    return;
  }
  if (command === "reset") {
    await reset();
    return;
  }
  if (command === "check") {
    await check();
    return;
  }
  console.error("usage: manual.ts <seed|reset|check>");
  process.exitCode = 2;
}

void main().catch((error: unknown) => {
  console.error(`Manual command failed: ${describeError(error)}`);
  process.exitCode = 1;
});
