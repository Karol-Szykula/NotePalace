import { useEffect, useState, type JSX } from "react";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { mountNoteFormEditor } from "src/gui/note-form/mountNoteFormEditor";
import { fakeMarkdown } from "../../fake-markdown";
import type { NoteFormData } from "src/entities/note-form-data";

const baseData: NoteFormData = {
  back: "4",
  extra: {},
  front: "What is 2 + 2?",
  id: 123,
  model: "Basic",
  tags: "math",
};

const imageData: NoteFormData = {
  ...baseData,
  front: "Which device is this?\n\n![[placeholder.svg]]",
};

const noSave = (): Promise<NoteFormData | null> => Promise.resolve(null);

export const Read = (): JSX.Element => (
  <BasicNoteForm
    data={baseData}
    onSave={noSave}
    renderMarkdown={fakeMarkdown}
  />
);

export const ReadWithImage = (): JSX.Element => (
  <BasicNoteForm
    data={imageData}
    onSave={noSave}
    renderMarkdown={fakeMarkdown}
  />
);

export const WithEditorHost = (): JSX.Element => {
  const [host] = useState(() => new NoteFormEditorHost());
  useEffect(() => {
    mountNoteFormEditor(host);
    return () => {
      host.destroy();
    };
  }, [host]);
  return (
    <BasicNoteForm
      data={imageData}
      editorHost={host}
      onSave={noSave}
      renderMarkdown={fakeMarkdown}
    />
  );
};

export const ReadWithList = (): JSX.Element => (
  <BasicNoteForm
    data={{
      ...baseData,
      back: "- first\n- second\n- third",
    }}
    onSave={noSave}
    renderMarkdown={fakeMarkdown}
  />
);

export const ReadWithError = (): JSX.Element => (
  <BasicNoteForm
    data={baseData}
    onSave={noSave}
    renderMarkdown={() => Promise.reject(new Error("boom"))}
  />
);
