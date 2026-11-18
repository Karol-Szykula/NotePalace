import type { Locator, Page } from "@playwright/test";
import { pageWith, syncDialogSelector } from "../../fixtures/windows";

const dialogTimeoutMs = 15_000;

export class SyncDialog {
  private readonly appPage: Page;

  constructor(appPage: Page) {
    this.appPage = appPage;
  }

  async root(): Promise<Locator> {
    return (await this.window()).locator(syncDialogSelector);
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
    return pageWith(this.appPage, syncDialogSelector, dialogTimeoutMs);
  }
}
