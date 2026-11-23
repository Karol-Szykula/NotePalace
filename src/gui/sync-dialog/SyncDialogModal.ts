import { Modal, type App } from "obsidian";
import { createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import type { SyncApplyResult } from "src/services/commands/sync/apply";
import { SyncDialog } from "./SyncDialog";
import { SyncDialogHost, type SyncDialogActions } from "./SyncDialogHost";

interface SyncReportData {
  readonly result: SyncApplyResult;
  readonly total: number;
}

interface SyncDialogModalOptions {
  readonly onClosed?: () => void;
  readonly report?: SyncReportData | undefined;
}

export class SyncDialogModal extends Modal {
  private isCloseRequested = false;
  private reactRoot: Root | null = null;
  private requestClose: (() => void) | null = null;

  constructor(
    app: App,
    private readonly actions: SyncDialogActions,
    private readonly options: SyncDialogModalOptions = {},
  ) {
    super(app);
  }

  override close(): void {
    if (this.isCloseRequested || this.requestClose === null) {
      this.isCloseRequested = false;
      super.close();
      return;
    }
    this.requestClose();
  }

  override onOpen(): void {
    const { contentEl } = this;
    this.modalEl.addClass("notepalace-sync-dialog-modal");
    contentEl.empty();
    this.reactRoot = createRoot(contentEl);
    if (this.options.report !== undefined) {
      const { result, total } = this.options.report;
      this.reactRoot.render(
        createElement(SyncDialog, {
          onClose: () => this.close(),
          phase: {
            applied: result.appliedCount,
            data: result.applied,
            kind: result.isStopped ? "stopped" : "done",
            total,
          },
        }),
      );
      return;
    }
    this.reactRoot.render(
      createElement(SyncDialogHost, {
        actions: this.actions,
        onClose: this.closeWithoutGuard,
        onRequestCloseChange: this.registerRequestClose,
      }),
    );
  }

  override onClose(): void {
    this.isCloseRequested = false;
    this.modalEl.removeClass("notepalace-sync-dialog-modal");
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.requestClose = null;
    this.contentEl.empty();
    this.options.onClosed?.();
  }

  private readonly closeWithoutGuard = (): void => {
    this.isCloseRequested = true;
    this.close();
  };

  private readonly registerRequestClose = (
    requestClose: (() => void) | null,
  ): void => {
    this.requestClose = requestClose;
  };
}
