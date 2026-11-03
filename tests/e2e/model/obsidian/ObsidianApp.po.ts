import type { Locator, Page } from "@playwright/test";
import { NoteFormView } from "../notepalace/NoteFormView.po";

export class ObsidianApp {
  readonly noteForm: NoteFormView;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.noteForm = new NoteFormView(
      page.locator(".note-form").filter({ visible: true }),
    );
  }

  get activeTab(): Locator {
    return this.page.locator(".workspace-tab-header.mod-active");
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
}
