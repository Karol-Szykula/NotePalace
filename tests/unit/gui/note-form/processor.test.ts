/**
 * @jest-environment jsdom
 *
 * Processor mounts React into document, so this suite runs in jsdom.
 */
import "obsidian-test-mocks/jest-setup";
import { App, TFile } from "obsidian-test-mocks/obsidian";
import type {
  MarkdownPostProcessorContext,
  Vault as ObsidianVault,
} from "obsidian";
import userEvent from "@testing-library/user-event";
import { act, screen, waitFor } from "@testing-library/react";
import { t } from "src/i18n";
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { mountNoteFormEditor } from "src/gui/note-form/mountNoteFormEditor";
import { createNoteFormHandler } from "src/gui/note-form/processor";
import type { NoteFormChild } from "src/gui/note-form/processor";
import { required } from "../../../helpers/required";
import { jsonEngine } from "../../../helpers/json-engine";

const notePath = "Note.md";
const noteLines = [
  "# Title",
  "```note-form",
  '{"front": "Q", "back": "A", "tags": "math"}',
  "```",
  "After",
];
const blockSource = '{"front": "Q", "back": "A", "tags": "math"}';

function renderText(markdown: string, el: HTMLElement): void {
  el.textContent = markdown;
}

function vaultWithNote(): ObsidianVault {
  const app = App.createConfigured__({
    files: { [notePath]: noteLines.join("\n") },
  });
  return app.vault as unknown as ObsidianVault;
}

function renderContext(children: NoteFormChild[]) {
  const ctx = {
    addChild: (child: NoteFormChild) => {
      children.push(child);
    },
    getSectionInfo: () => ({ lineEnd: 2, lineStart: 2 }),
    sourcePath: notePath,
  } as unknown as MarkdownPostProcessorContext;
  return ctx;
}

async function readNote(vault: ObsidianVault): Promise<string> {
  const note = vault.getAbstractFileByPath(notePath);
  if (!(note instanceof TFile)) {
    throw new Error(`could not read ${notePath}`);
  }
  return vault.read(note);
}

function mountChild(children: NoteFormChild[]): void {
  act(() => {
    required(children[0], "child").onload();
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("createNoteFormHandler", () => {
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

  test("given a form block when its front is clicked then mounts only the front editor", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );
    await handle(blockSource, el, ctx);
    mountChild(children);
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("Q"));

    // then
    expect(await screen.findByLabelText(t("noteForm.front"))).toHaveValue("Q");
    expect(screen.queryByLabelText(t("noteForm.back"))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(t("noteForm.tags"))).not.toBeInTheDocument();
    expect(screen.queryByLabelText("ID")).not.toBeInTheDocument();
  });

  test("given a file holding two blocks when processed then renders the error instead of a form", async () => {
    // given
    const twoBlocks = [
      "# Title",
      "```note-form",
      '{"front": "Q", "back": "A"}',
      "```",
      "```note-form",
      '{"front": "R", "back": "B"}',
      "```",
    ].join("\n");
    const app = App.createConfigured__({ files: { [notePath]: twoBlocks } });
    const vault = app.vault as unknown as ObsidianVault;
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );

    // when
    await handle(blockSource, el, ctx);

    // then
    expect(el.textContent).toBe(t("noteForm.multipleBlocks", { count: 2 }));
    expect(children).toHaveLength(0);
  });

  test("given a file that cannot be read when processed then renders the read error instead of a form", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    jest.spyOn(vault, "cachedRead").mockRejectedValue(new Error("unreadable"));
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );

    // when
    await handle(blockSource, el, ctx);

    // then
    expect(el.textContent).toBe(t("noteForm.unreadableFile"));
    expect(children).toHaveLength(0);
  });

  test("given a cloze block when its text is clicked then mounts only the text editor", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );
    const clozeSource =
      '{"model": "Cloze", "text": "Paris is {{c1::France}}", "tags": "geo"}';
    await handle(clozeSource, el, ctx);
    mountChild(children);
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("Paris is {{c1::France}}"));

    // then
    expect(await screen.findByLabelText(t("noteForm.text"))).toHaveValue(
      "Paris is {{c1::France}}",
    );
    expect(
      screen.queryByLabelText(t("noteForm.front")),
    ).not.toBeInTheDocument();
  });

  test("given an edited front when blurred then writes the block back to the note", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );
    await handle(blockSource, el, ctx);
    mountChild(children);
    const user = userEvent.setup();

    // when
    await user.click(screen.getByText("Q"));
    const front = await screen.findByLabelText(t("noteForm.front"));
    await user.clear(front);
    await user.type(front, "Q2");
    await user.tab();

    // then
    await waitFor(async () => {
      const content = await readNote(vault);
      expect(content).toContain('"front":"Q2"');
    });
    const content = await readNote(vault);
    expect(content).toBe(
      [
        "# Title",
        "```note-form",
        '{"front":"Q2","back":"A","model":"Basic","tags":"math"}',
        "```",
        "After",
      ].join("\n"),
    );
  });

  test("given an invalid block when processed then shows an error instead of the form", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => undefined,
      renderText,
      editorHost,
      jsonEngine,
    );

    // when
    await handle("not json {{{", el, ctx);

    // then
    expect(
      await screen.findByText(t("noteForm.invalidBlock")),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(t("noteForm.front")),
    ).not.toBeInTheDocument();
  });

  test("given a diverged note when processed then shows the conflict banner", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => "synced.diverged",
      renderText,
      editorHost,
      jsonEngine,
    );

    // when
    await handle(blockSource, el, ctx);
    mountChild(children);

    // then
    expect(await screen.findByText(t("banners.diverged"))).toBeInTheDocument();
    expect(screen.getByText("Q")).toBeInTheDocument();
  });

  test("given a clean note when processed then shows no banner", async () => {
    // given
    const vault = vaultWithNote();
    const children: NoteFormChild[] = [];
    const ctx = renderContext(children);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const handle = createNoteFormHandler(
      vault,
      () => "synced.clean",
      renderText,
      editorHost,
      jsonEngine,
    );

    // when
    await handle(blockSource, el, ctx);
    mountChild(children);

    // then
    expect(await screen.findByText("Q")).toBeInTheDocument();
    expect(screen.queryByText(t("banners.diverged"))).not.toBeInTheDocument();
  });
});
