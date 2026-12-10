import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import type { NoteFormData } from "src/entities/note-form-data";

export interface NoteFormEditorRequest {
  readonly anchor: HTMLElement;
  readonly data: NoteFormData;
  readonly fieldKey: NoteFormFieldKey;
  readonly formKey: string;
  readonly inputId: string;
  readonly isMultiline: boolean;
  readonly label: string;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
}

export type NoteFormEditorActive = NoteFormEditorRequest;

interface NoteFormEditorSnapshot {
  readonly active: NoteFormEditorActive | null;
  readonly rect: DOMRect | null;
}

const closeGraceMs = 5_000;
const focusRestoreMs = 50;

export class NoteFormEditorHost {
  private active: NoteFormEditorActive | null = null;
  private anchor: HTMLElement | null = null;
  private closeTimer: number | null = null;
  private container: HTMLElement | null = null;
  private readonly drafts = new Map<string, NoteFormData>();
  private flushActive: (() => void) | null = null;
  private focusTimer: number | null = null;
  private frame: number | null = null;
  private readonly listeners = new Set<() => void>();
  private previewEl: Element | null = null;
  private rect: DOMRect | null = null;
  private root: Root | null = null;
  private snapshot: NoteFormEditorSnapshot = { active: null, rect: null };

  mount(render: (host: NoteFormEditorHost) => ReactNode): void {
    if (this.container !== null) {
      return;
    }
    const container = document.createElement("div");
    container.className = noteFormClasses.editor;
    document.body.append(container);
    this.container = container;
    this.root = createRoot(container);
    this.root.render(render(this));
  }

  destroy(): void {
    this.disposeActive();
    this.root?.unmount();
    this.root = null;
    this.container?.remove();
    this.container = null;
    this.drafts.clear();
  }

  open(request: NoteFormEditorRequest): void {
    this.cancelClose();
    this.disposeActive();
    this.active = {
      ...request,
      data: this.drafts.get(request.formKey) ?? request.data,
    };
    this.setAnchor(request.anchor);
    this.attachListeners();
    this.notify();
  }

  register(formKey: string, onSave: NoteFormEditorRequest["onSave"]): void {
    if (this.active?.formKey !== formKey) {
      this.drafts.delete(formKey);
      return;
    }
    this.cancelClose();
    this.active = { ...this.active, onSave };
    this.notify();
  }

  unregister(formKey: string): void {
    if (this.active?.formKey !== formKey) {
      return;
    }
    this.flushActive?.();
    this.cancelClose();
    this.closeTimer = window.setTimeout(() => {
      this.closeTimer = null;
      if (this.active?.formKey === formKey) {
        this.close(true);
      }
    }, closeGraceMs);
  }

  isActive(formKey: string, fieldKey: NoteFormFieldKey): boolean {
    return (
      this.active?.formKey === formKey && this.active.fieldKey === fieldKey
    );
  }

  closeUnlessForm(formKey: string | undefined): void {
    if (
      formKey !== undefined &&
      this.active !== null &&
      this.active.formKey !== formKey
    ) {
      this.close(true);
    }
  }

  setFlush(formKey: string, flush: (() => void) | null): void {
    if (this.active?.formKey === formKey) {
      this.flushActive = flush;
    }
  }

  scheduleFocusRestore(
    formKey: string,
    fieldKey: NoteFormFieldKey,
    field: HTMLInputElement | HTMLTextAreaElement,
  ): void {
    this.cancelFocusRestore();
    this.focusTimer = window.setTimeout(() => {
      this.focusTimer = null;
      if (
        this.active?.formKey !== formKey ||
        this.active.fieldKey !== fieldKey
      ) {
        return;
      }
      if (!document.hasFocus()) {
        return;
      }
      const current = document.activeElement;
      const isPreview =
        current === null ||
        current === document.body ||
        (current instanceof Element &&
          current.closest(".markdown-preview-view") !== null);
      if (!isPreview) {
        return;
      }
      field.focus();
    }, focusRestoreMs);
  }

  refreshAnchor(formKey: string): void {
    if (this.active?.formKey !== formKey) {
      return;
    }
    const scope =
      this.previewEl?.isConnected === true ? this.previewEl : document;
    const anchors = scope.querySelectorAll<HTMLElement>(
      `[data-note-form-field="${this.active.fieldKey}"]`,
    );
    const anchor = Array.from(anchors).find(
      (element) => element.dataset["noteFormKey"] === formKey,
    );
    if (anchor !== undefined) {
      this.setAnchor(anchor);
      this.notify();
    }
  }

  close(clearDraft = false): void {
    this.flushActive?.();
    this.flushActive = null;
    if (this.active !== null && clearDraft) {
      this.drafts.delete(this.active.formKey);
    }
    this.disposeActive();
    this.notify();
  }

  rememberDraft(formKey: string, data: NoteFormData): void {
    this.drafts.set(formKey, data);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): NoteFormEditorSnapshot => this.snapshot;

  private attachListeners(): void {
    document.addEventListener("pointerdown", this.onPointerDown, true);
    document.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("resize", this.scheduleRectUpdate);
    window.addEventListener("scroll", this.scheduleRectUpdate, true);
  }

  private cancelFocusRestore(): void {
    if (this.focusTimer === null) {
      return;
    }
    window.clearTimeout(this.focusTimer);
    this.focusTimer = null;
  }

  private cancelClose(): void {
    if (this.closeTimer === null) {
      return;
    }
    window.clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  private detachListeners(): void {
    document.removeEventListener("pointerdown", this.onPointerDown, true);
    document.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("resize", this.scheduleRectUpdate);
    window.removeEventListener("scroll", this.scheduleRectUpdate, true);
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  private disposeActive(): void {
    this.cancelClose();
    this.cancelFocusRestore();
    this.detachListeners();
    this.flushActive = null;
    this.active = null;
    this.anchor = null;
    this.previewEl = null;
    this.rect = null;
  }

  private notify(): void {
    this.snapshot = { active: this.active, rect: this.rect };
    for (const listener of this.listeners) {
      listener();
    }
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (
      event.key === "Escape" &&
      this.container?.contains(event.target as Node) === true
    ) {
      this.close();
    }
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.container?.contains(event.target as Node) === true) {
      return;
    }
    this.close();
  };

  private readonly scheduleRectUpdate = (): void => {
    if (this.frame !== null) {
      return;
    }
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      if (this.anchor === null) {
        return;
      }
      this.rect = this.anchor.getBoundingClientRect();
      this.notify();
    });
  };

  private setAnchor(anchor: HTMLElement): void {
    this.anchor = anchor;
    this.previewEl = anchor.closest(".markdown-preview-view");
    this.rect = anchor.getBoundingClientRect();
  }
}
