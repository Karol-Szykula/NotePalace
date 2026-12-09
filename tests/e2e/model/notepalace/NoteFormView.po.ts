import type { Locator } from "@playwright/test";

export class NoteFormView {
  readonly root: Locator;

  constructor(root: Locator) {
    this.root = root;
  }

  field(label: string): Locator {
    return this.root.getByRole("textbox", { name: label, exact: true });
  }

  shows(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }
}
