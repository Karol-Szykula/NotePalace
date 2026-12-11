import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type JSX,
  type ReactNode,
} from "react";
import { mergeClasses } from "src/gui/classes";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormFieldKey } from "src/gui/note-form/field-keys";
import { t } from "src/i18n";

export type RenderMarkdown = (
  markdown: string,
  el: HTMLElement,
) => void | Promise<void>;

function renderFieldInto(
  el: HTMLDivElement | null,
  markdown: string,
  renderMarkdown: RenderMarkdown,
  reportError: (hasError: boolean) => void,
): void {
  if (el === null) {
    return;
  }
  el.innerHTML = "";
  reportError(false);
  void Promise.resolve(renderMarkdown(markdown, el)).catch(() => {
    reportError(true);
  });
}

interface RenderedMarkdownProps {
  readonly markdown: string;
  readonly renderMarkdown: RenderMarkdown;
}

function RenderedMarkdown({
  markdown,
  renderMarkdown,
}: RenderedMarkdownProps): JSX.Element {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hasError, setHasError] = useState(false);
  const lineStyle = {
    "--note-form-read-lines": markdown.split("\n").length,
  } as CSSProperties;

  useEffect(() => {
    renderFieldInto(ref.current, markdown, renderMarkdown, setHasError);
  }, [markdown, renderMarkdown]);

  return (
    <>
      <div
        className={mergeClasses(
          noteFormClasses.readValue,
          noteFormClasses.markdownRendered,
          noteFormClasses.readMultiline,
        )}
        ref={ref}
        style={lineStyle}
      />
      {hasError ? (
        <span className={noteFormClasses.error}>
          {t("noteForm.renderError")}
        </span>
      ) : null}
    </>
  );
}

interface NoteFormReadFieldProps {
  readonly fieldKey: NoteFormFieldKey;
  readonly formKey: string;
  readonly label: string;
  readonly markdown: string;
  readonly onClick: (anchor: HTMLElement) => void;
  readonly renderMarkdown: RenderMarkdown;
}

function NoteFormReadField({
  fieldKey,
  formKey,
  label,
  markdown,
  onClick,
  renderMarkdown,
}: NoteFormReadFieldProps): JSX.Element {
  return (
    <div className={noteFormClasses.field}>
      <span className={noteFormClasses.label}>{label}</span>
      <div
        data-note-form-field={fieldKey}
        data-note-form-key={formKey}
        onClick={(event) => onClick(event.currentTarget)}
      >
        <RenderedMarkdown markdown={markdown} renderMarkdown={renderMarkdown} />
      </div>
    </div>
  );
}

interface NoteFormActiveRowProps {
  readonly children: ReactNode;
  readonly label: string;
}

function NoteFormActiveRow({
  children,
  label,
}: NoteFormActiveRowProps): JSX.Element {
  return (
    <div className={noteFormClasses.field}>
      <span className={noteFormClasses.label}>{label}</span>
      {children}
    </div>
  );
}

interface NoteFormRowProps {
  readonly activeEditor?: ReactNode;
  readonly fieldKey: NoteFormFieldKey;
  readonly formKey: string;
  readonly label: string;
  readonly onReadClick: (anchor: HTMLElement) => void;
  readonly renderMarkdown: RenderMarkdown;
  readonly value: string;
}

export function NoteFormRow({
  activeEditor,
  fieldKey,
  formKey,
  label,
  onReadClick,
  renderMarkdown,
  value,
}: NoteFormRowProps): JSX.Element {
  if (activeEditor !== undefined) {
    return <NoteFormActiveRow label={label}>{activeEditor}</NoteFormActiveRow>;
  }
  return (
    <NoteFormReadField
      fieldKey={fieldKey}
      formKey={formKey}
      label={label}
      markdown={value}
      onClick={onReadClick}
      renderMarkdown={renderMarkdown}
    />
  );
}

interface NoteFormTagsRowProps {
  readonly activeEditor?: ReactNode;
  readonly formKey: string;
  readonly onReadClick: (anchor: HTMLElement) => void;
  readonly value: string;
}

export function NoteFormTagsRow({
  activeEditor,
  formKey,
  onReadClick,
  value,
}: NoteFormTagsRowProps): JSX.Element {
  if (activeEditor !== undefined) {
    return (
      <NoteFormActiveRow label={t("noteForm.tags")}>
        {activeEditor}
      </NoteFormActiveRow>
    );
  }
  return (
    <div className={noteFormClasses.field}>
      <span className={noteFormClasses.label}>{t("noteForm.tags")}</span>
      <span
        className={noteFormClasses.readValue}
        data-note-form-field="tags"
        data-note-form-key={formKey}
        onClick={(event) => onReadClick(event.currentTarget)}
      >
        {value}
      </span>
    </div>
  );
}
