import type { Locator, Page } from "@playwright/test";

export class NoteFormView {
  readonly editorRoot: Locator;
  readonly root: Locator;

  constructor(page: Page, root: Locator) {
    this.editorRoot = page.locator(".note-form-editor");
    this.root = root;
  }

  field(label: string): Locator {
    return this.editorRoot.getByRole("textbox", { name: label, exact: true });
  }

  shows(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }
}
