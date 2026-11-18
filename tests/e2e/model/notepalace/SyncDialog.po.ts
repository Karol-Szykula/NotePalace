import type { Locator, Page } from "@playwright/test";
import { setTimeout as sleep } from "node:timers/promises";

const dialogTimeoutMs = 15_000;
const pollMs = 100;

export class SyncDialog {
  private readonly appPage: Page;

  constructor(appPage: Page) {
    this.appPage = appPage;
  }

  async root(): Promise<Locator> {
    return (await this.window()).locator(".notepalace-sync-dialog");
  }

  async title(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__title");
  }

  async scanning(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__scanning");
  }

  async summary(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__summary");
  }

  async review(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__body");
  }

  async failed(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__failed");
  }

  async empty(): Promise<Locator> {
    return (await this.root()).locator(
      ".notepalace-sync-dialog__summary--empty",
    );
  }

  async retry(): Promise<Locator> {
    return (await this.root()).getByRole("button", { name: "Retry" });
  }

  async close(): Promise<void> {
    await (await this.root()).locator(".notepalace-sync-dialog__close").click();
  }

  private async window(): Promise<Page> {
    const deadline = Date.now() + dialogTimeoutMs;
    while (Date.now() < deadline) {
      for (const candidate of this.appPage.context().pages()) {
        const dialogs = await candidate
          .locator(".notepalace-sync-dialog")
          .count()
          .catch(() => 0);
        if (dialogs > 0) {
          return candidate;
        }
      }
      await sleep(pollMs);
    }
    throw new Error("the sync dialog did not open");
  }
}
