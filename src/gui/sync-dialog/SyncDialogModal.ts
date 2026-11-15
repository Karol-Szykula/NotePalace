import { Modal, type App } from "obsidian";
import { createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { SyncDialogHost, type SyncDialogActions } from "./SyncDialogHost";

export class SyncDialogModal extends Modal {
  private reactRoot: Root | null = null;

  constructor(
    app: App,
    private readonly actions: SyncDialogActions,
  ) {
    super(app);
  }

  override onOpen(): void {
    const { contentEl } = this;
    this.modalEl.addClass("notepalace-sync-dialog-modal");
    contentEl.empty();
    this.reactRoot = createRoot(contentEl);
    this.reactRoot.render(
      createElement(SyncDialogHost, {
        actions: this.actions,
        onClose: () => this.close(),
      }),
    );
  }

  override onClose(): void {
    this.modalEl.removeClass("notepalace-sync-dialog-modal");
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.contentEl.empty();
  }
}
