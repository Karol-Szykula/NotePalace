/**
 * @jest-environment jsdom
 *
 * Component rendering touches document, so this suite runs in jsdom.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClozeNoteForm } from "src/gui/note-form/ClozeNoteForm";
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { mountNoteFormEditor } from "src/gui/note-form/mountNoteFormEditor";
import type { NoteFormData } from "src/entities/note-form-data";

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
});

function formData(overrides: Partial<NoteFormData> = {}): NoteFormData {
  return {
    back: "Capital",
    extra: {},
    front: "Paris is {{c1::France}}",
    id: 9,
    model: "Cloze",
    tags: "geo",
    ...overrides,
  };
}

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

function renderForm(
  data: NoteFormData,
  onSave: (next: NoteFormData) => Promise<NoteFormData | null>,
): void {
  render(
    <ClozeNoteForm
      data={data}
      editorHost={editorHost}
      onSave={onSave}
      renderMarkdown={renderText}
    />,
  );
}

describe("ClozeNoteForm", () => {
  test("given cloze data when rendered then shows fields as markdown, not inputs", () => {
    // given
    const saves: NoteFormData[] = [];

    // when
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });

    // then
    expect(screen.getByText("Paris is {{c1::France}}")).toBeInTheDocument();
    expect(screen.queryByLabelText("Text")).not.toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  test("given the rendered text when clicked then shows only the text editor without an id row", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("Paris is {{c1::France}}"));

    // then
    expect(await screen.findByLabelText("Text")).toHaveValue(
      "Paris is {{c1::France}}",
    );
    expect(screen.queryByLabelText("Back Extra")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Tags")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Front")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("ID")).not.toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  test("given edited text when blurred then reports the merged note", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("Paris is {{c1::France}}"));
    const text = await screen.findByLabelText("Text");
    await user.clear(text);
    await user.type(text, "Lyon is beautiful");
    await user.tab();

    // then
    expect(saves).toEqual([
      {
        back: "Capital",
        extra: {},
        front: "Lyon is beautiful",
        id: 9,
        model: "Cloze",
        tags: "geo",
      },
    ]);
  });

  test("given edited text when the debounce fires then reports the merged note without a blur", async () => {
    // given
    jest.useFakeTimers();
    try {
      const saves: NoteFormData[] = [];
      renderForm(formData(), (next) => {
        saves.push(next);
        return Promise.resolve(next);
      });
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.click(screen.getByText("Paris is {{c1::France}}"));
      const text = screen.getByLabelText("Text");

      // when
      await user.clear(text);
      await user.type(text, "Lyon is beautiful");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(500);
      });

      // then
      expect(saves).toEqual([
        {
          back: "Capital",
          extra: {},
          front: "Lyon is beautiful",
          id: 9,
          model: "Cloze",
          tags: "geo",
        },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});
