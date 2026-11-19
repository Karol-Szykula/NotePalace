import os from "node:os";
import { defineConfig } from "@playwright/test";

const maxDefaultWorkers = 8;
const defaultWorkers = Math.max(
  1,
  Math.min(os.availableParallelism(), maxDefaultWorkers),
);

function workerCount(): number {
  const configured = process.env["E2E_WORKERS"];
  if (configured === undefined || configured === "") {
    return defaultWorkers;
  }
  const workers = Number(configured);
  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error(
      `E2E_WORKERS must be a positive integer, got ${configured}`,
    );
  }
  return workers;
}

export default defineConfig({
  expect: { timeout: 15_000 },
  fullyParallel: true,
  outputDir: "test-results",
  preserveOutput: "always",
  reporter: [["list"], ["html", { open: "never" }]],
  retries: 0,
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 120_000,
  workers: workerCount(),
});
