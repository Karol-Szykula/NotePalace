/**
 * @jest-environment jsdom
 *
 * Form identity is read from the rendered markdown DOM, so this suite runs in
 * jsdom.
 */
import { formInstanceFor } from "src/gui/note-form/form-instance";

const formKey = "Forms-7.md";

function viewWith(anchor: HTMLElement): HTMLDivElement {
  const view = document.createElement("div");
  view.className = "markdown-preview-view";
  view.append(anchor);
  document.body.append(view);
  return view;
}

function anchorIn(view: HTMLDivElement): HTMLDivElement {
  const anchor = document.createElement("div");
  view.append(anchor);
  return anchor;
}

afterEach(() => {
  document.body.innerHTML = "";
});

test("given two markdown views when their forms resolve then each view gets its own instance", () => {
  // given
  const firstView = viewWith(document.createElement("div"));
  const secondView = viewWith(document.createElement("div"));
  const firstAnchor = anchorIn(firstView);
  const secondAnchor = anchorIn(secondView);

  // when
  const firstInstance = formInstanceFor(firstAnchor, formKey);
  const secondInstance = formInstanceFor(secondAnchor, formKey);

  // then
  expect(firstInstance).not.toBe(secondInstance);
});

test("given one markdown view when its form remounts then the instance stays", () => {
  // given
  const view = viewWith(document.createElement("div"));
  const firstAnchor = anchorIn(view);
  const firstInstance = formInstanceFor(firstAnchor, formKey);
  firstAnchor.remove();

  // when
  const secondAnchor = anchorIn(view);
  const secondInstance = formInstanceFor(secondAnchor, formKey);

  // then
  expect(secondInstance).toBe(firstInstance);
});

test("given a preview view and a source view when their forms resolve then each view gets its own instance", () => {
  // given
  const previewView = viewWith(document.createElement("div"));
  const sourceView = document.createElement("div");
  sourceView.className = "markdown-source-view";
  const sourceAnchor = document.createElement("div");
  sourceView.append(sourceAnchor);
  document.body.append(sourceView);
  const previewAnchor = anchorIn(previewView);

  // when
  const previewInstance = formInstanceFor(previewAnchor, formKey);
  const sourceInstance = formInstanceFor(sourceAnchor, formKey);

  // then
  expect(sourceInstance).not.toBe(previewInstance);
});

test("given two forms in one view when their keys differ then each form gets its own instance", () => {
  // given
  const view = viewWith(document.createElement("div"));
  const firstAnchor = anchorIn(view);
  const secondAnchor = anchorIn(view);

  // when
  const firstInstance = formInstanceFor(firstAnchor, "First.md");
  const secondInstance = formInstanceFor(secondAnchor, "Second.md");

  // then
  expect(firstInstance).not.toBe(secondInstance);
});

test("given a form outside a markdown view when its form remounts then the instance stays", () => {
  // given
  const parent = document.createElement("div");
  document.body.append(parent);
  const firstAnchor = document.createElement("div");
  parent.append(firstAnchor);
  const firstInstance = formInstanceFor(firstAnchor, formKey);
  firstAnchor.remove();

  // when
  const secondAnchor = document.createElement("div");
  parent.append(secondAnchor);
  const secondInstance = formInstanceFor(secondAnchor, formKey);

  // then
  expect(secondInstance).toBe(firstInstance);
});

test("given forms outside markdown views but in one workspace leaf when they remount then the instance stays", () => {
  // given
  const leaf = document.createElement("div");
  leaf.className = "workspace-leaf";
  document.body.append(leaf);
  const firstParent = document.createElement("div");
  leaf.append(firstParent);
  const firstAnchor = document.createElement("div");
  firstParent.append(firstAnchor);
  const firstInstance = formInstanceFor(firstAnchor, formKey);
  firstParent.remove();

  // when
  const secondParent = document.createElement("div");
  leaf.append(secondParent);
  const secondAnchor = document.createElement("div");
  secondParent.append(secondAnchor);
  const secondInstance = formInstanceFor(secondAnchor, formKey);

  // then
  expect(secondInstance).toBe(firstInstance);
});

test("given a form outside a markdown view when it resolves twice then the instance is stable", () => {
  // given
  const anchor = document.createElement("div");
  document.body.append(anchor);

  // when
  const firstInstance = formInstanceFor(anchor, formKey);
  const secondInstance = formInstanceFor(anchor, formKey);

  // then
  expect(secondInstance).toBe(firstInstance);
});
