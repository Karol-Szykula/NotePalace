const viewInstances = new WeakMap<Element, Map<string, symbol>>();

export function formInstanceFor(anchor: HTMLElement, formKey: string): symbol {
  const view =
    anchor.closest(".markdown-preview-view, .markdown-source-view") ??
    anchor.closest(".workspace-leaf") ??
    anchor.parentElement ??
    anchor;
  const instances = viewInstances.get(view) ?? new Map<string, symbol>();
  if (!viewInstances.has(view)) {
    viewInstances.set(view, instances);
  }
  const existing = instances.get(formKey);
  if (existing !== undefined) {
    return existing;
  }
  const instance = Symbol("note-form");
  instances.set(formKey, instance);
  return instance;
}
