import {
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ChangeEvent,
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
    <NoteFormEditorOverlay
      active={snapshot.active}
      host={host}
      key={`${snapshot.active.formKey}:${snapshot.active.fieldKey}`}
      rect={snapshot.rect}
    />
  );
}

interface OverlayProps {
  readonly active: NoteFormEditorActive;
  readonly host: NoteFormEditorHost;
  readonly rect: DOMRect | null;
}

function NoteFormEditorOverlay({
  active,
  host,
  rect,
}: OverlayProps): JSX.Element {
  const { change, draft, flushSave, saveError } = useEditorDraft(active, host);
  const fieldRef = useRef<NoteFormEditorElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    host.setFlush(active.formKey, flushSave);
    return () => {
      host.setFlush(active.formKey, null);
    };
  }, [active.formKey, flushSave, host]);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field === null) {
      return;
    }
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [active.fieldKey, active.formKey]);

  const style =
    rect === null
      ? undefined
      : {
          height: `${rect.height}px`,
          left: `${rect.left}px`,
          top: `${rect.top}px`,
          width: `${rect.width}px`,
        };

  return (
    <div className={noteFormClasses.editorField} ref={rootRef} style={style}>
      <NoteFormEditorField
        active={active}
        fieldRef={fieldRef}
        onBlur={(event) =>
          handleEditorBlur(event, rootRef.current, active, host, flushSave)
        }
        onChange={change}
        onExit={() => host.close()}
        saveError={saveError}
        value={fieldValue(draft, active.fieldKey)}
      />
    </div>
  );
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

interface EditorFieldProps {
  readonly active: NoteFormEditorActive;
  readonly fieldRef: RefObject<NoteFormEditorElement | null>;
  readonly onBlur: (event: FocusEvent<NoteFormEditorElement>) => void;
  readonly onChange: (value: string) => void;
  readonly onExit: () => void;
  readonly saveError: string | null;
  readonly value: string;
}

function NoteFormEditorField({
  active,
  fieldRef,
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
