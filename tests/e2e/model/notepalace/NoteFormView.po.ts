import type { Locator } from "@playwright/test";

export class NoteFormView {
  readonly root: Locator;

  constructor(root: Locator) {
    this.root = root;
  }

  shows(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }
}
