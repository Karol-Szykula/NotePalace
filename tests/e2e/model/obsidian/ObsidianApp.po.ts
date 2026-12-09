import type { Locator, Page } from "@playwright/test";
import { NoteFormView } from "../notepalace/NoteFormView.po";
import { SyncDialog } from "../notepalace/SyncDialog.po";

interface ObsidianWindow {
  readonly app: {
    readonly commands: {
      executeCommandById: (id: string) => boolean;
    };
    readonly workspace: {
      readonly getLeavesOfType: (viewType: string) => Array<{
        detach: () => void;
      }>;
    };
  };
}

export class ObsidianApp {
  readonly noteForm: NoteFormView;
  readonly syncDialog: SyncDialog;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.noteForm = new NoteFormView(
      page.locator(".note-form").filter({ visible: true }),
    );
    this.syncDialog = new SyncDialog(page);
  }

  get activeTab(): Locator {
    return this.page.locator(".workspace-tab-header.mod-active");
  }

  get syncStatus(): Locator {
    return this.page.locator(".notepalace-sync-status");
  }

  get readingView(): Locator {
    return this.page.locator(".markdown-preview-view");
  }

  async openNote(title: string): Promise<void> {
    await this.page
      .locator(".nav-file-title")
      .getByText(title, { exact: true })
      .click();
  }

  async closeNote(): Promise<void> {
    await this.page.evaluate(() => {
      const host = window as unknown as ObsidianWindow;
      host.app.workspace.getLeavesOfType("markdown")[0]?.detach();
    });
  }

  async runCommand(id: string): Promise<void> {
    const executed = await this.page.evaluate((commandId) => {
      const host = window as unknown as ObsidianWindow;
      return host.app.commands.executeCommandById(commandId);
    }, id);
    if (!executed) {
      throw new Error(`no command with id ${id}`);
    }
  }

  async clickRibbon(label: string): Promise<void> {
    await this.page
      .locator(`.side-dock-ribbon-action[aria-label="${label}"]`)
      .click();
  }
}
