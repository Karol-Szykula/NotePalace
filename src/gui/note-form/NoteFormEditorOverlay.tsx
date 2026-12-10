import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type JSX,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { noteFormClasses } from "src/gui/note-form/classes";
import type {
  NoteFormEditorActive,
  NoteFormEditorHost,
} from "src/gui/note-form/editor-host";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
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
      formRect={snapshot.formRect}
      host={host}
      key={snapshot.active.formKey}
      typography={snapshot.formTypography}
    />
  );
}

interface FormProps {
  readonly active: NoteFormEditorActive;
  readonly formRect: DOMRect | null;
  readonly host: NoteFormEditorHost;
  readonly typography: NoteFormTypography | null;
}

function NoteFormEditorForm({
  active,
  formRect,
  host,
  typography,
}: FormProps): JSX.Element {
  const { change, draft, flushSave, saveError } = useEditorDraft(active, host);
  const formRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const form = formRef.current;
    if (form === null) {
      return;
    }
    host.setFormHeight(form.getBoundingClientRect().height);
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

function formStyle(
  formRect: DOMRect | null,
  typography: NoteFormTypography | null,
): CSSProperties {
  const rectStyle =
    formRect === null
      ? {}
      : {
          left: `${formRect.left}px`,
          top: `${formRect.top}px`,
          width: `${formRect.width}px`,
        };
  const typographyStyle =
    typography === null
      ? {}
      : {
          fontFamily: typography.fontFamily,
          fontSize: typography.fontSize,
          lineHeight: typography.lineHeight,
        };
  return { ...rectStyle, ...typographyStyle };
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
  readonly host: NoteFormEditorHost;
  readonly rootRef: RefObject<HTMLDivElement | null>;
  readonly saveError: string | null;
  readonly value: string;
}

function NoteFormActiveEditor({
  active,
  change,
  flushSave,
  host,
  rootRef,
  saveError,
  value,
}: ActiveEditorProps): JSX.Element {
  const fieldRef = useRef<NoteFormEditorElement | null>(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field === null) {
      return;
    }
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [active.fieldKey, active.formKey]);

  return (
    <NoteFormEditorField
      active={active}
      fieldRef={fieldRef}
      height={active.fieldHeight}
      onBlur={(event) =>
        handleEditorBlur(event, rootRef.current, active, host, flushSave)
      }
      onChange={(value) => change(active.fieldKey, value)}
      onExit={() => host.close()}
      saveError={saveError}
      value={value}
    />
  );
}

interface EditorFieldProps {
  readonly active: NoteFormEditorActive;
  readonly fieldRef: RefObject<NoteFormEditorElement | null>;
  readonly height: number;
  readonly onBlur: (event: FocusEvent<NoteFormEditorElement>) => void;
  readonly onChange: (value: string) => void;
  readonly onExit: () => void;
  readonly saveError: string | null;
  readonly value: string;
}

function NoteFormEditorField({
  active,
  fieldRef,
  height,
  onBlur,
  onChange,
  onExit,
  saveError,
  value,
}: EditorFieldProps): JSX.Element {
  const fieldProps = {
    "aria-label": active.label,
    className: noteFormClasses.input,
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
    style: { height: `${height}px` },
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
