import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FocusEvent,
  type JSX,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { mergeClasses } from "src/gui/classes";
import { noteFormClasses } from "src/gui/note-form/classes";
import type {
  NoteFormEditorActive,
  NoteFormEditorHost,
} from "src/gui/note-form/editor-host";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import { formStyle } from "src/gui/note-form/form-style";
import type { NoteFormTypography } from "src/gui/note-form/form-typography";
import { NoteFormFieldsRows } from "src/gui/note-form/NoteFormFieldsRows";
import { fieldValue } from "src/gui/note-form/note-form-values";
import { useEditorDraft } from "src/gui/note-form/useEditorDraft";

type NoteFormEditorElement = HTMLInputElement | HTMLTextAreaElement;

interface OverlayRootProps {
  readonly host: NoteFormEditorHost;
}

export function NoteFormEditorOverlayRoot({
  host,
}: OverlayRootProps): JSX.Element | null {
  const snapshot = useSyncExternalStore(host.subscribe, host.getSnapshot);
  if (snapshot.active === null) {
    return null;
  }
  return (
    <NoteFormEditorForm
      active={snapshot.active}
      formHeight={snapshot.formHeight}
      formRect={snapshot.formRect}
      host={host}
      key={snapshot.active.formKey}
      typography={snapshot.formTypography}
    />
  );
}

interface FormProps {
  readonly active: NoteFormEditorActive;
  readonly formHeight: number;
  readonly formRect: DOMRect | null;
  readonly host: NoteFormEditorHost;
  readonly typography: NoteFormTypography | null;
}

function NoteFormEditorForm({
  active,
  formHeight,
  formRect,
  host,
  typography,
}: FormProps): JSX.Element {
  const { change, draft, flushSave, saveError } = useEditorDraft(active, host);
  const formRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    reportFormHeight(host, formRef.current);
  }, [
    active.fieldHeight,
    active.fieldKey,
    draft,
    formRect?.width,
    host,
    saveError,
  ]);

  const editor = (
    <NoteFormActiveEditor
      active={active}
      change={change}
      flushSave={flushSave}
      formHeight={formHeight}
      host={host}
      rootRef={rootRef}
      saveError={saveError}
      value={fieldValue(draft, active.fieldKey)}
    />
  );
  const style = formStyle(formRect, typography);

  return (
    <div className={noteFormClasses.editorForm} ref={rootRef} style={style}>
      <div className={noteFormClasses.form} ref={formRef}>
        <NoteFormFieldsRows
          activeEditor={editor}
          activeField={active.fieldKey}
          data={draft}
          formKey={active.formKey}
          onReadClick={(key, anchor, inputId, label, isMultiline) =>
            switchFormField({
              anchor,
              host,
              inputId,
              isMultiline,
              key,
              label,
            })
          }
          renderMarkdown={active.renderMarkdown}
          shape={active.shape}
        />
      </div>
    </div>
  );
}

function reportFormHeight(
  host: NoteFormEditorHost,
  form: HTMLDivElement | null,
): void {
  if (form === null) {
    return;
  }
  host.setFormHeight(form.getBoundingClientRect().height);
}

function handleEditorBlur(
  event: FocusEvent<NoteFormEditorElement>,
  root: HTMLElement | null,
  active: NoteFormEditorActive,
  host: NoteFormEditorHost,
  flushSave: () => void,
): void {
  if (!host.isActive(active.formKey, active.fieldKey)) {
    return;
  }
  flushSave();
  if (
    root !== null &&
    event.relatedTarget instanceof Node &&
    root.contains(event.relatedTarget)
  ) {
    return;
  }
  host.scheduleFocusRestore(
    active.formKey,
    active.fieldKey,
    event.currentTarget,
  );
}

interface SwitchFormFieldInput {
  readonly anchor: HTMLElement;
  readonly host: NoteFormEditorHost;
  readonly inputId: string;
  readonly isMultiline: boolean;
  readonly key: NoteFormFieldKey;
  readonly label: string;
}

function switchFormField({
  anchor,
  host,
  inputId,
  isMultiline,
  key,
  label,
}: SwitchFormFieldInput): void {
  host.switchField(
    key,
    inputId,
    label,
    isMultiline,
    anchor.getBoundingClientRect().height,
  );
}

interface ActiveEditorProps {
  readonly active: NoteFormEditorActive;
  readonly change: (
    fieldKey: NoteFormEditorActive["fieldKey"],
    value: string,
  ) => void;
  readonly flushSave: () => void;
  readonly formHeight: number;
  readonly host: NoteFormEditorHost;
  readonly rootRef: RefObject<HTMLDivElement | null>;
  readonly saveError: string | null;
  readonly value: string;
}

function NoteFormActiveEditor({
  active,
  change,
  flushSave,
  formHeight,
  host,
  rootRef,
  saveError,
  value,
}: ActiveEditorProps): JSX.Element {
  const fieldRef = useRef<NoteFormEditorElement | null>(null);
  const [hasChanged, setHasChanged] = useState(false);

  useLayoutEffect(() => {
    setHasChanged(false);
  }, [active.fieldKey, active.formKey]);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field === null) {
      return;
    }
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [active.fieldKey, active.formKey]);

  useEffect(() => {
    const field = fieldRef.current;
    if (field === null) {
      return;
    }
    host.revealField(field);
  }, [active.formAnchor, active.fieldKey, formHeight, host, value]);

  return (
    <NoteFormEditorField
      active={active}
      fieldRef={fieldRef}
      minHeight={hasChanged ? undefined : active.fieldHeight}
      onBlur={(event) =>
        handleEditorBlur(event, rootRef.current, active, host, flushSave)
      }
      onChange={(value) => {
        setHasChanged(true);
        change(active.fieldKey, value);
      }}
      onExit={() => host.close()}
      saveError={saveError}
      value={value}
    />
  );
}

interface EditorFieldProps {
  readonly active: NoteFormEditorActive;
  readonly fieldRef: RefObject<NoteFormEditorElement | null>;
  readonly minHeight: number | undefined;
  readonly onBlur: (event: FocusEvent<NoteFormEditorElement>) => void;
  readonly onChange: (value: string) => void;
  readonly onExit: () => void;
  readonly saveError: string | null;
  readonly value: string;
}

function NoteFormEditorField({
  active,
  fieldRef,
  minHeight,
  onBlur,
  onChange,
  onExit,
  saveError,
  value,
}: EditorFieldProps): JSX.Element {
  const fieldProps = {
    "aria-label": active.label,
    className: active.isMultiline
      ? mergeClasses(noteFormClasses.input, noteFormClasses.inputMultiline)
      : noteFormClasses.input,
    id: active.inputId,
    onBlur,
    onChange: (event: ChangeEvent<NoteFormEditorElement>) =>
      onChange(event.target.value),
    onKeyDown: (event: KeyboardEvent<NoteFormEditorElement>) => {
      if (event.key === "Escape" || event.key === "Tab") {
        event.preventDefault();
        onExit();
      }
    },
    ref: (element: NoteFormEditorElement | null) => {
      fieldRef.current = element;
    },
    style:
      minHeight === undefined ? undefined : { minHeight: `${minHeight}px` },
    value,
  };
  return (
    <>
      {active.isMultiline ? (
        <textarea {...fieldProps} />
      ) : (
        <input {...fieldProps} type="text" />
      )}
      {saveError === null ? null : (
        <span className={noteFormClasses.error}>{saveError}</span>
      )}
    </>
  );
}
