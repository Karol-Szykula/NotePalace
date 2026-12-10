import { createElement } from "react";
import type { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { NoteFormEditorOverlayRoot } from "src/gui/note-form/NoteFormEditorOverlay";

export function mountNoteFormEditor(host: NoteFormEditorHost): void {
  host.mount((editorHost) =>
    createElement(NoteFormEditorOverlayRoot, { host: editorHost }),
  );
}
