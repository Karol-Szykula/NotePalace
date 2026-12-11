interface FormViewportParams {
  readonly container: HTMLElement | null;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly onLayout: () => void;
  readonly onPointerDown: (event: PointerEvent) => void;
}

const caretMargin = 16;
const fallbackLineHeightPx = 16;

function wheelDelta(
  event: WheelEvent,
  scroller: HTMLElement,
): { readonly x: number; readonly y: number } {
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return {
      x: event.deltaX * scroller.clientWidth,
      y: event.deltaY * scroller.clientHeight,
    };
  }
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    const lineHeight = Number.parseFloat(getComputedStyle(scroller).lineHeight);
    const factor =
      Number.isFinite(lineHeight) && lineHeight > 0
        ? lineHeight
        : fallbackLineHeightPx;
    return { x: event.deltaX * factor, y: event.deltaY * factor };
  }
  return { x: event.deltaX, y: event.deltaY };
}

export class FormViewport {
  private anchor: HTMLElement | null = null;
  private readonly container: HTMLElement | null;
  private fieldBottom = 0;
  private followCaret = true;
  private hasFieldBottom = false;
  private isRestoring = false;
  private lastScrollLeft = 0;
  private lastScrollTop = 0;
  private readonly observer: ResizeObserver | null;
  private readonly params: FormViewportParams;
  private restoreFrame: number | null = null;
  private revealFrame: number | null = null;

  constructor(anchor: HTMLElement, params: FormViewportParams) {
    this.params = params;
    this.container = params.container;
    this.observer = new ResizeObserver(params.onLayout);
    this.observe(anchor);
    document.addEventListener("pointerdown", params.onPointerDown, true);
    document.addEventListener("keydown", params.onKeyDown, true);
    window.addEventListener("resize", params.onLayout);
    window.addEventListener("scroll", params.onLayout, true);
    window.addEventListener("scroll", this.onScroll, true);
    window.addEventListener("wheel", this.onUserWheel, {
      capture: true,
      passive: true,
    });
    this.container?.addEventListener("wheel", this.onWheel, {
      passive: false,
    });
  }

  dispose(): void {
    document.removeEventListener(
      "pointerdown",
      this.params.onPointerDown,
      true,
    );
    document.removeEventListener("keydown", this.params.onKeyDown, true);
    window.removeEventListener("resize", this.params.onLayout);
    window.removeEventListener("scroll", this.params.onLayout, true);
    window.removeEventListener("scroll", this.onScroll, true);
    window.removeEventListener("wheel", this.onUserWheel, true);
    this.container?.removeEventListener("wheel", this.onWheel);
    this.observer?.disconnect();
    this.cancelRestore();
    this.cancelReveal();
  }

  observe(anchor: HTMLElement): void {
    this.cancelReveal();
    this.anchor = anchor;
    this.observer?.disconnect();
    this.observer?.observe(anchor);
    if (!this.followCaret) {
      this.scheduleRestore();
    }
  }

  resetReveal(): void {
    this.cancelRestore();
    this.cancelReveal();
    this.followCaret = true;
    this.hasFieldBottom = false;
    this.isRestoring = false;
  }

  reveal(field: HTMLElement): void {
    if (this.isRestoring) {
      this.rememberFieldBottom(field);
      return;
    }
    if (!this.followCaret) {
      if (!this.isFieldBottomVisible()) {
        this.rememberFieldBottom(field);
        return;
      }
      this.followCaret = true;
    }
    this.revealNow(field);
    this.rememberFieldBottom(field);
    if (this.revealFrame !== null) {
      return;
    }
    this.revealFrame = window.requestAnimationFrame(() => {
      this.revealFrame = null;
      if (this.followCaret) {
        this.revealNow(field);
      }
    });
  }

  private cancelRestore(): void {
    if (this.restoreFrame === null) {
      return;
    }
    window.cancelAnimationFrame(this.restoreFrame);
    this.restoreFrame = null;
  }

  private cancelReveal(): void {
    if (this.revealFrame === null) {
      return;
    }
    window.cancelAnimationFrame(this.revealFrame);
    this.revealFrame = null;
  }

  private captureScroll(): void {
    const scroller = this.scroller();
    if (scroller === null) {
      return;
    }
    this.lastScrollTop = scroller.scrollTop;
    this.lastScrollLeft = scroller.scrollLeft;
  }

  private isFieldBottomVisible(): boolean {
    const scroller = this.scroller();
    if (scroller === null || !this.hasFieldBottom) {
      return false;
    }
    const viewRect = scroller.getBoundingClientRect();
    const bottom = viewRect.top + this.fieldBottom - scroller.scrollTop;
    return bottom > viewRect.top && bottom <= viewRect.bottom - caretMargin;
  }

  private rememberFieldBottom(field: HTMLElement): void {
    const scroller = this.scroller();
    if (scroller === null) {
      return;
    }
    const fieldRect = field.getBoundingClientRect();
    const viewRect = scroller.getBoundingClientRect();
    this.fieldBottom = fieldRect.bottom - viewRect.top + scroller.scrollTop;
    this.hasFieldBottom = true;
  }

  private restoreNow(): void {
    if (this.followCaret) {
      return;
    }
    const scroller = this.scroller();
    if (scroller === null) {
      return;
    }
    const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    scroller.scrollTop = Math.min(maxTop, Math.max(0, this.lastScrollTop));
    scroller.scrollLeft = Math.min(maxLeft, Math.max(0, this.lastScrollLeft));
  }

  private scheduleRestore(): void {
    this.cancelRestore();
    this.isRestoring = true;
    this.restoreFrame = window.requestAnimationFrame(() => {
      this.restoreFrame = null;
      this.restoreNow();
      this.isRestoring = false;
    });
  }

  private revealNow(field: HTMLElement): void {
    const scroller = this.scroller();
    if (scroller === null) {
      return;
    }
    const fieldRect = field.getBoundingClientRect();
    const viewRect = scroller.getBoundingClientRect();
    if (fieldRect.bottom > viewRect.bottom - caretMargin) {
      scroller.scrollTop += fieldRect.bottom - viewRect.bottom + caretMargin;
    }
  }

  private scroller(): HTMLElement | null {
    return (
      this.anchor?.closest<HTMLElement>(
        ".markdown-preview-view, .cm-scroller",
      ) ?? null
    );
  }

  private readonly onScroll = (event: Event): void => {
    const scroller = this.scroller();
    if (scroller === null || event.target !== scroller) {
      return;
    }
    if (this.isRestoring) {
      return;
    }
    this.lastScrollTop = scroller.scrollTop;
    this.lastScrollLeft = scroller.scrollLeft;
  };

  private readonly onUserWheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.metaKey) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Node)) {
      return;
    }
    const inScroller = this.scroller()?.contains(target) === true;
    const inHost = this.container?.contains(target) === true;
    if (inScroller || inHost) {
      this.captureScroll();
      this.followCaret = false;
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.metaKey) {
      return;
    }
    const scroller = this.scroller();
    if (scroller === null) {
      return;
    }
    const delta = wheelDelta(event, scroller);
    const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const nextTop = Math.min(maxTop, Math.max(0, scroller.scrollTop + delta.y));
    const nextLeft = Math.min(
      maxLeft,
      Math.max(0, scroller.scrollLeft + delta.x),
    );
    if (nextTop === scroller.scrollTop && nextLeft === scroller.scrollLeft) {
      return;
    }
    event.preventDefault();
    scroller.scrollTop = nextTop;
    scroller.scrollLeft = nextLeft;
  };
}
