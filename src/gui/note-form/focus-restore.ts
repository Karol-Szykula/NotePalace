const focusRestoreMs = 50;

export function scheduleFocusRestore(
  field: HTMLInputElement | HTMLTextAreaElement,
  isActive: () => boolean,
): number {
  return window.setTimeout(() => {
    if (!isActive()) {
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
