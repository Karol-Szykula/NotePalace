import type { Locator } from "@playwright/test";

export class NoteFormView {
  readonly root: Locator;

  constructor(root: Locator) {
    this.root = root;
  }

  done(): Locator {
    return this.root.getByRole("button", { name: "Done", exact: true });
  }

  edit(): Locator {
    return this.root.getByRole("button", { name: "Edit", exact: true });
  }

  field(label: string): Locator {
    return this.root.getByLabel(label, { exact: true });
  }

  shows(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }
}
