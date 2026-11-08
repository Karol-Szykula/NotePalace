import { Modal } from "obsidian";
import { createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { SyncDialog } from "./SyncDialog";

export class SyncDialogModal extends Modal {
  private reactRoot: Root | null = null;

  override onOpen(): void {
    const { contentEl } = this;
    this.modalEl.addClass("notepalace-sync-dialog-modal");
    contentEl.empty();
    this.reactRoot = createRoot(contentEl);
    this.reactRoot.render(
      createElement(SyncDialog, { onClose: () => this.close() }),
    );
  }

  override onClose(): void {
    this.modalEl.removeClass("notepalace-sync-dialog-modal");
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.contentEl.empty();
  }
}
