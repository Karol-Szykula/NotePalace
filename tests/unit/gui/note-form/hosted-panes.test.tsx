/**
 * @jest-environment jsdom
 *
 * Multiple preview forms and the editor host share document, so this suite
 * runs in jsdom.
 */
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { mountNoteFormEditor } from "src/gui/note-form/mountNoteFormEditor";
import type { NoteFormData } from "src/entities/note-form-data";

const formKey = "Forms-7.md";

let editorHost: NoteFormEditorHost;

beforeEach(() => {
  editorHost = new NoteFormEditorHost();
  act(() => {
    mountNoteFormEditor(editorHost);
  });
});

afterEach(() => {
  act(() => {
    editorHost.destroy();
  });
  jest.restoreAllMocks();
});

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

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

function renderPane(
  onSave: (next: NoteFormData) => Promise<NoteFormData | null>,
): HTMLDivElement {
  const { container } = render(
    <div className="markdown-preview-view">
      <BasicNoteForm
        data={formData()}
        editorHost={editorHost}
        formKey={formKey}
        onSave={onSave}
        renderMarkdown={renderText}
      />
    </div>,
  );
  const pane = container.querySelector(".markdown-preview-view");
  if (pane === null) {
    throw new Error("the pane is not rendered");
  }
  return pane as HTMLDivElement;
}

const saveFirst = (): Promise<NoteFormData | null> => Promise.resolve(null);
const saveSecond = (): Promise<NoteFormData | null> => Promise.resolve(null);

test("given a draft in one pane when the same form opens in another pane then the other pane keeps its own data", async () => {
  // given
  const user = userEvent.setup();
  const firstPane = renderPane(saveFirst);
  const secondPane = renderPane(saveSecond);
  await user.click(within(firstPane).getByText("4", { exact: true }));
  const firstEditor = screen.getByRole("textbox", { name: "Back" });
  await user.clear(firstEditor);
  await user.type(firstEditor, "draft");
  await user.keyboard("{Escape}");

  // when
  await user.click(within(secondPane).getByText("4", { exact: true }));

  // then
  expect(screen.getByRole("textbox", { name: "Back" })).toHaveValue("4");
});

test("given two forms in one markdown view when one is edited then the other keeps its read view", async () => {
  // given
  const user = userEvent.setup();
  const { container } = render(
    <div className="markdown-preview-view">
      <BasicNoteForm
        data={formData()}
        editorHost={editorHost}
        formKey="First.md"
        onSave={saveFirst}
        renderMarkdown={renderText}
      />
      <BasicNoteForm
        data={formData()}
        editorHost={editorHost}
        formKey="Second.md"
        onSave={saveSecond}
        renderMarkdown={renderText}
      />
    </div>,
  );
  const firstForm = container.querySelector<HTMLElement>(
    '[data-note-form-form="First.md"]',
  );
  const secondForm = container.querySelector<HTMLElement>(
    '[data-note-form-form="Second.md"]',
  );
  if (firstForm === null || secondForm === null) {
    throw new Error("the forms are not rendered");
  }

  // when
  await user.click(within(firstForm).getByText("4", { exact: true }));

  // then
  expect(screen.getByRole("textbox", { name: "Back" })).toHaveValue("4");
  expect(
    within(firstForm).queryByText("4", { exact: true }),
  ).not.toBeInTheDocument();
  expect(within(secondForm).getByText("4", { exact: true })).toBeVisible();
});

test("given an editing form in one pane when the same form mounts in another pane then the editor stays in the first pane", async () => {
  // given
  const user = userEvent.setup();
  const firstPane = renderPane(saveFirst);
  await user.click(within(firstPane).getByText("4", { exact: true }));
  const editor = screen.getByRole("textbox", { name: "Back" });
  const activeSave = editorHost.getSnapshot().active?.onSave;

  // when
  const secondPane = renderPane(saveSecond);

  // then
  expect(editor).toHaveValue("4");
  expect(editorHost.getSnapshot().active?.onSave).toBe(activeSave);
  expect(editorHost.getSnapshot().active?.onSave).not.toBe(saveSecond);
  expect(
    within(firstPane).queryByText("4", { exact: true }),
  ).not.toBeInTheDocument();
  expect(within(secondPane).getByText("4", { exact: true })).toBeVisible();
});
