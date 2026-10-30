import { defineConfig } from "@playwright/test";

export default defineConfig({
  expect: { timeout: 15_000 },
  fullyParallel: false,
  outputDir: "test-results",
  preserveOutput: "always",
  reporter: [["list"], ["html", { open: "never" }]],
  retries: 0,
  testDir: "./playwright/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 120_000,
  workers: 1,
});
