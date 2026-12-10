/**
 * @jest-environment jsdom
 *
 * The editor host tracks the preview form rect from window events, so this
 * suite runs in jsdom.
 */
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import type { NoteFormEditorRequest } from "src/gui/note-form/editor-host";
import { noteShapeFor } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

const formKey = "Forms-7.md";
const initialRect = new DOMRect(10, 20, 300, 120);
const movedRect = new DOMRect(12, 22, 320, 140);

function formData(): NoteFormData {
  return {
    back: "4",
    extra: {},
    front: "What is 2 + 2?",
    id: 7,
    model: "Basic",
    tags: "math",
  };
}

function requestFor(
  anchor: HTMLElement,
  formInstance: symbol = Symbol("note-form"),
): NoteFormEditorRequest {
  return {
    data: formData(),
    fieldHeight: 24,
    fieldKey: "primary",
    formAnchor: anchor,
    formInstance,
    formKey,
    inputId: "note-form-front",
    isMultiline: true,
    label: "Front",
    onSave: () => Promise.resolve(null),
    renderMarkdown: () => undefined,
    shape: noteShapeFor("Basic"),
  };
}

function anchorWithRect(readRect: () => DOMRect): HTMLDivElement {
  const anchor = document.createElement("div");
  Object.defineProperty(anchor, "getBoundingClientRect", { value: readRect });
  document.body.append(anchor);
  return anchor;
}

let host: NoteFormEditorHost;

beforeEach(() => {
  jest.useFakeTimers();
  jest
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((callback) => window.setTimeout(() => callback(0), 0));
  host = new NoteFormEditorHost();
});

afterEach(() => {
  host.destroy();
  jest.useRealTimers();
  jest.restoreAllMocks();
  document.body.innerHTML = "";
});

test("given a detached form anchor when the window scrolls then the host keeps the last rect", () => {
  // given
  const anchor = anchorWithRect(() =>
    anchor.isConnected ? initialRect : new DOMRect(0, 0, 0, 0),
  );
  host.open(requestFor(anchor));
  const openedRect = host.getSnapshot().formRect;

  // when
  anchor.remove();
  window.dispatchEvent(new Event("scroll"));
  jest.advanceTimersByTime(0);

  // then
  expect(host.getSnapshot().formRect).toBe(openedRect);
});

test("given a moved form anchor when the window scrolls then the host follows its rect", () => {
  // given
  let currentRect = initialRect;
  const anchor = anchorWithRect(() => currentRect);
  host.open(requestFor(anchor));

  // when
  currentRect = movedRect;
  window.dispatchEvent(new Event("scroll"));
  jest.advanceTimersByTime(0);

  // then
  expect(host.getSnapshot().formRect).toBe(movedRect);
});

test("given another pane registering for the same form when the host edits then the active pane stays", () => {
  // given
  const activeAnchor = anchorWithRect(() => initialRect);
  const otherAnchor = anchorWithRect(() => movedRect);
  const activeInstance = Symbol("active");
  const saveActive = (): Promise<NoteFormData | null> => Promise.resolve(null);
  const saveOther = (): Promise<NoteFormData | null> => Promise.resolve(null);
  host.open({
    ...requestFor(activeAnchor, activeInstance),
    onSave: saveActive,
  });

  // when
  host.register(formKey, saveOther, otherAnchor, Symbol("other"));

  // then
  const snapshot = host.getSnapshot();
  expect(snapshot.active?.formAnchor).toBe(activeAnchor);
  expect(snapshot.active?.formInstance).toBe(activeInstance);
  expect(snapshot.active?.onSave).toBe(saveActive);
  expect(snapshot.formRect).toBe(initialRect);
});

test("given the active pane registering again when its form remounts then the host follows it", () => {
  // given
  const firstAnchor = anchorWithRect(() => initialRect);
  const secondAnchor = anchorWithRect(() => movedRect);
  const instance = Symbol("active");
  const saveFirst = (): Promise<NoteFormData | null> => Promise.resolve(null);
  const saveSecond = (): Promise<NoteFormData | null> => Promise.resolve(null);
  host.open({ ...requestFor(firstAnchor, instance), onSave: saveFirst });

  // when
  host.register(formKey, saveSecond, secondAnchor, instance);

  // then
  const snapshot = host.getSnapshot();
  expect(snapshot.active?.formAnchor).toBe(secondAnchor);
  expect(snapshot.active?.onSave).toBe(saveSecond);
  expect(snapshot.formRect).toBe(movedRect);
});

test("given a draft in one pane when the same form opens in another pane then the other pane keeps its own data", () => {
  // given
  const draftInstance = Symbol("draft");
  const otherInstance = Symbol("other");
  const otherAnchor = anchorWithRect(() => movedRect);
  host.rememberDraft(draftInstance, { ...formData(), back: "draft" });

  // when
  host.open(requestFor(otherAnchor, otherInstance));

  // then
  expect(host.getSnapshot().active?.data.back).toBe("4");
});

test("given a draft in one pane when the same form reopens then the draft is kept", () => {
  // given
  const instance = Symbol("active");
  const anchor = anchorWithRect(() => initialRect);
  host.rememberDraft(instance, { ...formData(), back: "draft" });

  // when
  host.open(requestFor(anchor, instance));

  // then
  expect(host.getSnapshot().active?.data.back).toBe("draft");
});

test("given another pane unregistering for the same form when the host edits then the active save is not flushed", () => {
  // given
  const activeAnchor = anchorWithRect(() => initialRect);
  const activeInstance = Symbol("active");
  let flushes = 0;
  host.open(requestFor(activeAnchor, activeInstance));
  host.setFlush(formKey, () => {
    flushes += 1;
  });

  // when
  host.unregister(formKey, Symbol("other"));

  // then
  expect(flushes).toBe(0);
  expect(host.getSnapshot().active?.formInstance).toBe(activeInstance);
});
