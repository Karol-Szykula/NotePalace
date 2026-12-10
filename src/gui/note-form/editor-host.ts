import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import { formTypographyOf, type NoteFormTypography } from "./form-typography";
import type { RenderMarkdown } from "src/gui/note-form/NoteFormRow";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

export interface NoteFormEditorRequest {
  readonly data: NoteFormData;
  readonly fieldHeight: number;
  readonly fieldKey: NoteFormFieldKey;
  readonly formAnchor: HTMLElement;
  readonly formInstance: symbol;
  readonly formKey: string;
  readonly inputId: string;
  readonly isMultiline: boolean;
  readonly label: string;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

export type NoteFormEditorActive = NoteFormEditorRequest;

export interface NoteFormEditorSnapshot {
  readonly active: NoteFormEditorActive | null;
  readonly formHeight: number;
  readonly formRect: DOMRect | null;
  readonly formTypography: NoteFormTypography | null;
}

const closeGraceMs = 5_000;
const focusRestoreMs = 50;

export class NoteFormEditorHost {
  private active: NoteFormEditorActive | null = null;
  private closeTimer: number | null = null;
  private container: HTMLElement | null = null;
  private readonly drafts = new Map<symbol, NoteFormData>();
  private flushActive: (() => void) | null = null;
  private focusTimer: number | null = null;
  private formAnchor: HTMLElement | null = null;
  private formHeight = 0;
  private formRect: DOMRect | null = null;
  private formTypography: NoteFormTypography | null = null;
  private frame: number | null = null;
  private readonly listeners = new Set<() => void>();
  private resizeObserver: ResizeObserver | null = null;
  private root: Root | null = null;
  private snapshot: NoteFormEditorSnapshot = {
    active: null,
    formHeight: 0,
    formRect: null,
    formTypography: null,
  };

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
      data: this.drafts.get(request.formInstance) ?? request.data,
    };
    this.setFormAnchor(request.formAnchor);
    this.formHeight = this.formRect?.height ?? 0;
    this.attachListeners();
    this.notify();
  }

  register(
    formKey: string,
    onSave: NoteFormEditorRequest["onSave"],
    formAnchor: HTMLElement,
    formInstance: symbol,
  ): void {
    if (this.active?.formKey !== formKey) {
      this.drafts.delete(formInstance);
      return;
    }
    if (this.active.formInstance !== formInstance) {
      return;
    }
    this.cancelClose();
    this.active = { ...this.active, formAnchor, onSave };
    this.setFormAnchor(formAnchor);
    this.notify();
  }

  unregister(formKey: string, formInstance: symbol): void {
    if (this.active?.formKey !== formKey) {
      return;
    }
    if (this.active.formInstance !== formInstance) {
      return;
    }
    this.flushActive?.();
    this.cancelClose();
    if (this.formAnchor?.isConnected === true) {
      return;
    }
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

  switchField(
    fieldKey: NoteFormFieldKey,
    inputId: string,
    label: string,
    isMultiline: boolean,
    fieldHeight: number,
  ): void {
    if (this.active === null) {
      return;
    }
    this.active = {
      ...this.active,
      fieldHeight,
      fieldKey,
      inputId,
      isMultiline,
      label,
    };
    this.notify();
  }

  setFormHeight(height: number): void {
    if (this.active === null || this.formHeight === height) {
      return;
    }
    this.formHeight = height;
    this.notify();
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

  close(clearDraft = false): void {
    this.flushActive?.();
    this.flushActive = null;
    if (this.active !== null && clearDraft) {
      this.drafts.delete(this.active.formInstance);
    }
    this.disposeActive();
    this.notify();
  }

  rememberDraft(formInstance: symbol, data: NoteFormData): void {
    this.drafts.set(formInstance, data);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): NoteFormEditorSnapshot => this.snapshot;

  private attachListeners(): void {
    document.addEventListener("pointerdown", this.onPointerDown, true);
    document.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("resize", this.scheduleRectUpdate);
    window.addEventListener("scroll", this.scheduleRectUpdate, true);
  }

  private cancelClose(): void {
    if (this.closeTimer === null) {
      return;
    }
    window.clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  private cancelFocusRestore(): void {
    if (this.focusTimer === null) {
      return;
    }
    window.clearTimeout(this.focusTimer);
    this.focusTimer = null;
  }

  private detachListeners(): void {
    document.removeEventListener("pointerdown", this.onPointerDown, true);
    document.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("resize", this.scheduleRectUpdate);
    window.removeEventListener("scroll", this.scheduleRectUpdate, true);
    this.resizeObserver?.disconnect();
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
    this.formAnchor = null;
    this.formHeight = 0;
    this.formRect = null;
    this.formTypography = null;
  }

  private notify(): void {
    this.snapshot = {
      active: this.active,
      formHeight: this.formHeight,
      formRect: this.formRect,
      formTypography: this.formTypography,
    };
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
    if (this.container?.contains(event.target as Node) !== true) {
      this.close();
    }
  };

  private readonly scheduleRectUpdate = (): void => {
    if (this.frame !== null) {
      return;
    }
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      if (!this.formAnchor?.isConnected) {
        return;
      }
      this.formRect = this.formAnchor.getBoundingClientRect();
      this.notify();
    });
  };

  private setFormAnchor(anchor: HTMLElement): void {
    this.formAnchor = anchor;
    this.formRect = anchor.getBoundingClientRect();
    this.formTypography = formTypographyOf(anchor);
    this.resizeObserver ??= new ResizeObserver(this.scheduleRectUpdate);
    this.resizeObserver.disconnect();
    this.resizeObserver.observe(anchor);
  }
}
