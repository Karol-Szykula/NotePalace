import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import type {
  NoteFormEditorHost,
  NoteFormEditorSnapshot,
} from "src/gui/note-form/editor-host";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import { formInstanceFor } from "src/gui/note-form/form-instance";
import type { NoteFormReadClick } from "src/gui/note-form/NoteFormFieldsRows";
import type { RenderMarkdown } from "src/gui/note-form/NoteFormRow";
import type { NoteShape } from "src/entities/note-shapes";
import type { NoteFormData } from "src/entities/note-form-data";

interface NoteFormHostingParams {
  readonly data: NoteFormData;
  readonly editorHost?: NoteFormEditorHost | undefined;
  readonly formKey: string;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
  readonly shape: NoteShape;
}

interface NoteFormHosting {
  readonly isHosted: boolean;
  readonly openEditor: NoteFormReadClick;
  readonly placeholderHeight: number | undefined;
  readonly rootRef: RefObject<HTMLDivElement | null>;
}

interface OpenEditorParams {
  readonly data: NoteFormData;
  readonly editorHost?: NoteFormEditorHost | undefined;
  readonly formKey: string;
  readonly onSave: (data: NoteFormData) => Promise<NoteFormData | null>;
  readonly renderMarkdown: RenderMarkdown;
  readonly rootRef: RefObject<HTMLDivElement | null>;
  readonly shape: NoteShape;
}

interface FieldRequest {
  readonly anchor: HTMLElement;
  readonly inputId: string;
  readonly isMultiline: boolean;
  readonly key: NoteFormFieldKey;
  readonly label: string;
}

function openEditorFor(params: OpenEditorParams, field: FieldRequest): void {
  const formAnchor = params.rootRef.current;
  if (params.editorHost === undefined || formAnchor === null) {
    return;
  }
  params.editorHost.open({
    data: params.data,
    fieldHeight: field.anchor.getBoundingClientRect().height,
    fieldKey: field.key,
    formAnchor,
    formInstance: formInstanceFor(formAnchor, params.formKey),
    formKey: params.formKey,
    inputId: field.inputId,
    isMultiline: field.isMultiline,
    label: field.label,
    onSave: params.onSave,
    renderMarkdown: params.renderMarkdown,
    shape: params.shape,
  });
}

const noopSubscribe = (): (() => void) => () => undefined;
const noopSnapshot = (): null => null;

export function useNoteFormHosting({
  data,
  editorHost,
  formKey,
  onSave,
  renderMarkdown,
  shape,
}: NoteFormHostingParams): NoteFormHosting {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [instance, setInstance] = useState<symbol | null>(null);
  const snapshot = useSyncExternalStore<NoteFormEditorSnapshot | null>(
    editorHost?.subscribe ?? noopSubscribe,
    editorHost?.getSnapshot ?? noopSnapshot,
  );

  useLayoutEffect(() => {
    const formAnchor = rootRef.current;
    if (formAnchor === null) {
      return;
    }
    setInstance(formInstanceFor(formAnchor, formKey));
  }, [formKey]);

  useEffect(() => {
    const formAnchor = rootRef.current;
    if (editorHost === undefined || formAnchor === null) {
      return;
    }
    const formInstance = formInstanceFor(formAnchor, formKey);
    editorHost.register(formKey, onSave, formAnchor, formInstance);
    return () => {
      editorHost.unregister(formKey, formInstance);
    };
  }, [editorHost, formKey, onSave]);

  const openEditor: NoteFormReadClick = (
    key,
    anchor,
    inputId,
    label,
    isMultiline,
  ) =>
    openEditorFor(
      {
        data,
        editorHost,
        formKey,
        onSave,
        renderMarkdown,
        rootRef,
        shape,
      },
      { anchor, inputId, isMultiline, key, label },
    );

  const active = snapshot?.active ?? null;
  const isHosted = instance !== null && active?.formInstance === instance;
  return {
    isHosted,
    openEditor,
    placeholderHeight: isHosted ? snapshot?.formHeight : undefined,
    rootRef,
  };
}
