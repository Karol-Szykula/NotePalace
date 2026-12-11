import type { Locator, Page } from "@playwright/test";

export class NoteFormView {
  readonly editorForm: Locator;
  readonly editorRoot: Locator;
  readonly paneForms: Locator;
  readonly preview: Locator;
  readonly root: Locator;

  constructor(page: Page, root: Locator) {
    this.editorForm = page.locator(".note-form-editor__form");
    this.editorRoot = page.locator(".note-form-editor");
    this.paneForms = page
      .locator(
        ".markdown-preview-view .note-form, .markdown-preview-view .note-form-placeholder",
      )
      .filter({ visible: true });
    this.preview = page.locator(".note-form-placeholder");
    this.root = root;
  }

  field(label: string): Locator {
    return this.editorRoot.getByRole("textbox", { name: label, exact: true });
  }

  readField(field: "primary" | "secondary" | "tags"): Locator {
    return this.editorRoot.locator(`[data-note-form-field="${field}"]`);
  }

  previewField(field: "primary" | "secondary" | "tags"): Locator {
    return this.root.locator(`[data-note-form-field="${field}"]`);
  }

  shows(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }
}
