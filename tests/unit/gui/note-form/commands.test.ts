/**
 * @jest-environment jsdom
 *
 * App.createConfigured__ touches DOM globals, so this suite runs in jsdom.
 */
import "obsidian-test-mocks/jest-setup";
import { App } from "obsidian-test-mocks/obsidian";
import { Notice } from "obsidian-test-mocks/obsidian";
import type { Command, Vault as ObsidianVault } from "obsidian";
import { waitFor } from "@testing-library/react";
import {
  createNoteFormFile,
  noteFormBlock,
  noteFormTemplate,
  registerNoteFormCommands,
  uniqueNoteFormPath,
} from "src/gui/note-form/commands";
import { t } from "src/i18n";

function mockVault(): ObsidianVault {
  const app = App.createConfigured__({ files: {} });
  return app.vault as unknown as ObsidianVault;
}

describe("noteFormTemplate", () => {
  test("given a new form when templated then emits empty editable keys", async () => {
    // given
    const template = 'front: ""\nback: ""\nmodel: "Basic"\ntags: ""\n';

    // when
    const built = noteFormTemplate();

    // then
    expect(built).toBe(template);
    expect(built).not.toContain("id");
  });

  test("given the cloze model when templated then emits native cloze keys", async () => {
    // given
    const template = 'text: ""\nback_extra: ""\nmodel: "Cloze"\ntags: ""\n';

    // when
    const built = noteFormTemplate("Cloze");

    // then
    expect(built).toBe(template);
    expect(built).not.toContain("id");
  });
});

describe("noteFormBlock", () => {
  test("given a template when wrapped then emits a fenced code block", async () => {
    // given
    const template = noteFormTemplate();

    // when
    const block = noteFormBlock();

    // then
    expect(block).toBe(`\`\`\`note-form\n${template}\`\`\`\n`);
  });

  test("given the cloze model when wrapped then emits a cloze fenced block", async () => {
    // given
    const template = noteFormTemplate("Cloze");

    // when
    const block = noteFormBlock("Cloze");

    // then
    expect(block).toBe(`\`\`\`note-form\n${template}\`\`\`\n`);
  });
});

describe("uniqueNoteFormPath", () => {
  test("given an empty vault when resolved then uses the base name", async () => {
    // given
    const vault = mockVault();

    // when
    const path = uniqueNoteFormPath(vault);

    // then
    expect(path).toBe("Untitled.md");
  });

  test("given taken names when resolved then appends the next counter", async () => {
    // given
    const app = App.createConfigured__({
      files: { "Untitled.md": "x", "Untitled 1.md": "x" },
    });
    const vault = app.vault as unknown as ObsidianVault;

    // when
    const path = uniqueNoteFormPath(vault);

    // then
    expect(path).toBe("Untitled 2.md");
  });
});

describe("createNoteFormFile", () => {
  test("given an empty vault when created then opens the new file", async () => {
    // given
    const vault = mockVault();
    const openFile = jest.fn();
    const app = {
      vault,
      workspace: { getLeaf: () => ({ openFile }) },
    };

    // when
    await createNoteFormFile(
      app as unknown as Parameters<typeof createNoteFormFile>[0],
    );

    // then
    await waitFor(() => {
      expect(vault.getAbstractFileByPath("Untitled.md")).not.toBeNull();
    });
    expect(openFile).toHaveBeenCalledTimes(1);
  });
});

interface RegisteredCommand {
  editorCallback?: (editor: FakeEditor) => void;
  id: string;
}

interface FakeEditor {
  getValue(): string;
  replaceSelection(text: string): void;
}

function insertCommand(): {
  editor: FakeEditor;
  registered: RegisteredCommand;
} {
  const commands: RegisteredCommand[] = [];
  registerNoteFormCommands({
    addCommand: (command: Command) => {
      commands.push(command as unknown as RegisteredCommand);
      return command;
    },
    app: { vault: mockVault() },
  } as unknown as Parameters<typeof registerNoteFormCommands>[0]);
  const registered = commands.find(
    (command) => command.id === "insert-note-form",
  );
  if (registered === undefined) {
    throw new Error("insert-note-form was not registered");
  }
  const editor: FakeEditor = {
    getValue: () => "",
    replaceSelection: jest.fn(),
  };
  return { editor, registered };
}

describe("insert-note-form", () => {
  test("given a file without a block when inserted then the block is added", () => {
    // given
    const { editor, registered } = insertCommand();

    // when
    registered.editorCallback?.(editor);

    // then
    expect(editor.replaceSelection).toHaveBeenCalledWith(noteFormBlock());
  });

  test("given a file that already holds a block when inserted then nothing is added", () => {
    // given
    const { editor, registered } = insertCommand();
    editor.getValue = () => noteFormBlock();
    const notice = jest.spyOn(Notice.prototype, "constructor__");

    // when
    registered.editorCallback?.(editor);

    // then
    expect(editor.replaceSelection).not.toHaveBeenCalled();
    expect(notice).toHaveBeenCalledWith(
      t("notice.singleNotePerFile"),
      expect.anything(),
    );
  });
});
