import type { Locator, Page } from "@playwright/test";
import { pageWith, syncDialogSelector } from "../../fixtures/windows";

const dialogTimeoutMs = 15_000;

function exactText(value: string): RegExp {
  return new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
}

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

  async mapFields(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__map-fields");
  }

  async mappingSection(modelName: string): Promise<Locator> {
    return this.sectionTitled(modelName);
  }

  async targetFor(modelName: string, field: string): Promise<Locator> {
    const page = await this.window();
    const section = await this.mappingSection(modelName);
    return section
      .locator(".notepalace-shared__list-row")
      .filter({ has: page.locator("strong", { hasText: exactText(field) }) })
      .locator("select");
  }

  async save(): Promise<Locator> {
    return (await this.window()).getByRole("button", { name: "Save" });
  }

  async apply(): Promise<Locator> {
    return (await this.root()).getByRole("button", { name: "Apply" });
  }

  async applying(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__applying");
  }

  async closePrompt(): Promise<Locator> {
    return (await this.root()).getByText("Stop the run and close?");
  }

  async stop(): Promise<Locator> {
    return (await this.root()).getByRole("button", { name: "Stop" });
  }

  async stopAndClose(): Promise<Locator> {
    return (await this.root()).getByRole("button", { name: "Stop and close" });
  }

  async resultLine(): Promise<Locator> {
    return (await this.root()).locator(".notepalace-sync-dialog__result-line");
  }

  async reportGroup(title: string): Promise<Locator> {
    const page = await this.window();
    return page
      .locator(".notepalace-sync-dialog__result-report section")
      .filter({
        has: page.locator(".notepalace-sync-dialog__report-group-title", {
          hasText: exactText(title),
        }),
      });
  }

  async reportNotesIn(title: string): Promise<Locator> {
    return (await this.reportGroup(title)).locator(
      ".notepalace-sync-dialog__report-notes li",
    );
  }

  async categorySection(title: string): Promise<Locator> {
    return this.sectionTitled(title);
  }

  async categoryCount(title: string): Promise<Locator> {
    return (await this.categorySection(title)).locator(
      "> summary > .notepalace-sync-dialog__section-count",
    );
  }

  async rowsIn(title: string): Promise<Locator> {
    return (await this.categorySection(title)).locator(
      ".notepalace-sync-dialog__row",
    );
  }

  async rowTitle(row: Locator): Promise<Locator> {
    return row.locator(".notepalace-sync-dialog__row-title");
  }

  async rowWithTitle(title: string, text: string): Promise<Locator> {
    const page = await this.window();
    return (await this.rowsIn(title)).filter({
      has: page.locator(".notepalace-sync-dialog__row-title", {
        hasText: text,
      }),
    });
  }

  async rowTrigger(row: Locator): Promise<Locator> {
    return row.locator(".notepalace-sync-dialog__row-trigger");
  }

  async rowDetails(row: Locator): Promise<Locator> {
    return row.locator(".notepalace-sync-dialog__row-details");
  }

  async choice(row: Locator, label: string): Promise<Locator> {
    return row.getByRole("radio", { name: label });
  }

  async blockedGroup(modelName: string): Promise<Locator> {
    const page = await this.window();
    return (await this.categorySection("Needs mapping"))
      .locator(".notepalace-sync-dialog__section")
      .filter({
        has: page.locator(".notepalace-sync-dialog__section-title", {
          hasText: exactText(modelName),
        }),
      });
  }

  private async sectionTitled(title: string): Promise<Locator> {
    const page = await this.window();
    return page.locator(".notepalace-sync-dialog__section").filter({
      has: page.locator(".notepalace-sync-dialog__section-title", {
        hasText: exactText(title),
      }),
    });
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
