import { Notice } from "obsidian";
import type { App, Command, Vault } from "obsidian";
import {
  basicModelName,
  clozeModelName,
  noteFormLanguage,
  noticeTimeout,
} from "src/conf/constants";
import { noteShapeFor } from "src/entities/note-shapes";
import { containsNoteForm } from "src/gui/note-form/auto-preview";
import { t } from "src/i18n";

const newFileBaseName = "Untitled";

export function noteFormTemplate(model: string = basicModelName): string {
  const shape = noteShapeFor(model);
  return (
    `${shape.primaryKey}: ""\n` +
    `${shape.secondaryKey}: ""\n` +
    `model: "${shape.model}"\n` +
    `tags: ""\n`
  );
}

export function noteFormBlock(model: string = basicModelName): string {
  return `\`\`\`${noteFormLanguage}\n${noteFormTemplate(model)}\`\`\`\n`;
}

export function uniqueNoteFormPath(
  vault: Vault,
  baseName = newFileBaseName,
): string {
  const directPath = `${baseName}.md`;
  if (!vault.getAbstractFileByPath(directPath)) {
    return directPath;
  }
  let counter = 1;
  for (;;) {
    const candidate = `${baseName} ${counter}.md`;
    if (!vault.getAbstractFileByPath(candidate)) {
      return candidate;
    }
    counter += 1;
  }
}

export async function createNoteFormFile(
  app: App,
  model: string = basicModelName,
): Promise<void> {
  const path = uniqueNoteFormPath(app.vault);
  const file = await app.vault.create(path, noteFormBlock(model));
  await app.workspace.getLeaf().openFile(file);
}

interface NoteFormCommandHost {
  addCommand(command: Command): Command;
  app: App;
}

export function registerNoteFormCommands(plugin: NoteFormCommandHost): void {
  plugin.addCommand({
    id: "insert-note-form",
    name: t("commandNames.insertNoteForm"),
    editorCallback: (editor) => {
      if (containsNoteForm(editor.getValue())) {
        new Notice(t("notice.singleNotePerFile"), noticeTimeout);
        return;
      }
      editor.replaceSelection(noteFormBlock());
    },
  });
  plugin.addCommand({
    id: "new-note-form-file",
    name: t("commandNames.newNoteFile"),
    callback: () => {
      void createNoteFormFile(plugin.app);
    },
  });
  plugin.addCommand({
    id: "new-cloze-note-file",
    name: t("commandNames.newClozeNoteFile"),
    callback: () => {
      void createNoteFormFile(plugin.app, clozeModelName);
    },
  });
}
