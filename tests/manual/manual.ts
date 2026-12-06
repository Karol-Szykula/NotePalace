import { describeError } from "src/utils";
import { ManualUsageError } from "./lib/fixtures";
import { prepareManualSession } from "./lib/session";
import { parseManualArgs } from "./lib/session-state";

async function prepare(args: readonly string[]): Promise<void> {
  const parsed = parseManualArgs(args);
  const result = await prepareManualSession(
    process.cwd(),
    parsed.selector,
    parsed.isKeep,
  );
  console.log(
    `Manual prepare-test: ready (${result.report.scenarios.join(", ")}; seeds ${result.report.seeds.join(", ")}). ${String(result.report.decks)} decks, ${String(result.report.notes)} notes, ${String(result.report.vaultNotes)} vault notes, ${String(result.report.media)} media.`,
  );
  console.log(`Anki: ${result.ankiUrl}`);
  console.log(`Vault: ${result.vaultPath}`);
  console.log(
    'Obsidian is opening; click "Trust author and enable plugins" once.',
  );
  console.log("Run the command again to reset the manual session.");
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (command === "prepare-test") {
    await prepare(args);
    return;
  }
  console.error("usage: manual.ts prepare-test [scenario] [--keep]");
  process.exitCode = 2;
}

void main().catch((error: unknown) => {
  console.error(`Manual command failed: ${describeError(error)}`);
  process.exitCode = error instanceof ManualUsageError ? 2 : 1;
});
