/**
 * @jest-environment jsdom
 *
 * Component rendering touches document, so this suite runs in jsdom.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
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
  jest.restoreAllMocks();
});

function formData(overrides: Partial<NoteFormData> = {}): NoteFormData {
  return {
    back: "4",
    extra: {},
    front: "What is 2+2?",
    id: 123,
    model: "Basic",
    tags: "math",
    ...overrides,
  };
}

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

const ignoreSave = (): Promise<NoteFormData | null> => Promise.resolve(null);

function renderForm(
  data: NoteFormData,
  onSave: (next: NoteFormData) => Promise<NoteFormData | null>,
): void {
  render(
    <BasicNoteForm
      data={data}
      editorHost={editorHost}
      onSave={onSave}
      renderMarkdown={renderText}
    />,
  );
}

describe("BasicNoteForm", () => {
  test("given form data when rendered then shows the fields as markdown, not inputs", () => {
    // given
    const saves: NoteFormData[] = [];

    // when
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });

    // then
    expect(screen.getByText("What is 2+2?")).toBeInTheDocument();
    expect(screen.queryByLabelText("Front")).not.toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  test("given rendered markdown when the read view shows then the value is scoped for markdown styling", () => {
    // given
    const data = formData();

    // when
    renderForm(data, ignoreSave);

    // then
    expect(screen.getByText("What is 2+2?")).toHaveClass("markdown-rendered");
  });

  test("given a front with an image when rendered then passes the field to the renderer", () => {
    // given
    const rendered: string[] = [];
    render(
      <BasicNoteForm
        data={formData({ front: "Q ![[a.png]]" })}
        onSave={ignoreSave}
        renderMarkdown={(markdown, el) => {
          rendered.push(markdown);
          el.textContent = markdown;
        }}
      />,
    );

    // when
    // (rendered by the read view)

    // then
    expect(rendered).toEqual(["Q ![[a.png]]", "4"]);
    expect(screen.getByText("Q ![[a.png]]")).toBeInTheDocument();
  });

  test("given a renderer that fails when rendered then shows an error", async () => {
    // given
    render(
      <BasicNoteForm
        data={formData()}
        onSave={ignoreSave}
        renderMarkdown={() => Promise.reject(new Error("boom"))}
      />,
    );

    // when
    // (rendered by the read view)

    // then
    expect(
      (await screen.findAllByText("Error: could not render the field.")).length,
    ).toBeGreaterThan(0);
  });

  test("given the rendered front when clicked then shows only the front editor without an id row", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("What is 2+2?"));

    // then
    expect(await screen.findByLabelText("Front")).toHaveValue("What is 2+2?");
    expect(screen.queryByLabelText("Back")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Tags")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("ID")).not.toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  test("given an edited front when blurred then reports the merged note", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("What is 2+2?"));
    const front = await screen.findByLabelText("Front");
    await user.clear(front);
    await user.type(front, "What is 3+3?");
    await user.tab();

    // then
    expect(saves).toEqual([
      {
        back: "4",
        extra: {},
        front: "What is 3+3?",
        id: 123,
        model: "Basic",
        tags: "math",
      },
    ]);
  });

  test("given the rendered tags when edited then reports the merged note", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("math", { exact: true }));
    const tags = await screen.findByLabelText("Tags");
    await user.clear(tags);
    await user.type(tags, "science");
    await user.tab();

    // then
    expect(saves).toEqual([{ ...formData(), tags: "science" }]);
  });

  test("given an edited front when the back is edited next then the merged note keeps both fields", async () => {
    // given
    const saves: NoteFormData[] = [];
    renderForm(formData(), (next) => {
      saves.push(next);
      return Promise.resolve(next);
    });
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("What is 2+2?"));
    const front = await screen.findByLabelText("Front");
    await user.clear(front);
    await user.type(front, "What is 3+3?");
    await user.click(screen.getByText("4", { exact: true }));
    const back = await screen.findByLabelText("Back");
    await user.clear(back);
    await user.type(back, "6");
    await user.tab();

    // then
    expect(saves[saves.length - 1]).toEqual({
      ...formData(),
      back: "6",
      front: "What is 3+3?",
    });
  });

  test("given a focused front when the blur is not a user exit then keeps the editor focused", async () => {
    // given
    jest.useFakeTimers();
    try {
      jest.spyOn(document, "hasFocus").mockReturnValue(true);
      renderForm(formData(), (next) => Promise.resolve(next));
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.click(screen.getByText("What is 2+2?"));
      const front = screen.getByLabelText("Front");

      // when
      act(() => {
        front.blur();
      });
      act(() => {
        jest.advanceTimersByTime(50);
      });

      // then
      expect(front).toHaveFocus();
      expect(screen.getByLabelText("Front")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  test("given a failing save when the debounce fires then shows the save error", async () => {
    // given
    jest.useFakeTimers();
    try {
      renderForm(formData(), () => Promise.resolve(null));
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.click(screen.getByText("What is 2+2?"));
      const front = screen.getByLabelText("Front");
      await user.clear(front);
      await user.type(front, "What is 3+3?");

      // when
      await act(async () => {
        await jest.advanceTimersByTimeAsync(500);
      });
      await act(async () => {});

      // then
      expect(
        screen.getByText("Error: could not save the note-form block."),
      ).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  test("given an edited front when the debounce fires then reports the merged note without a blur", async () => {
    // given
    jest.useFakeTimers();
    try {
      const saves: NoteFormData[] = [];
      renderForm(formData(), (next) => {
        saves.push(next);
        return Promise.resolve(next);
      });
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.click(screen.getByText("What is 2+2?"));
      const front = screen.getByLabelText("Front");

      // when
      await user.clear(front);
      await user.type(front, "What is 3+3?");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(500);
      });

      // then
      expect(saves).toEqual([
        {
          back: "4",
          extra: {},
          front: "What is 3+3?",
          id: 123,
          model: "Basic",
          tags: "math",
        },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});
