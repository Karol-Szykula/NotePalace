import { useEffect, useRef, useState, type FocusEvent, type JSX } from "react";
import { mergeClasses } from "src/gui/classes";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormElement } from "src/gui/note-form/focus-store";
import { t } from "src/i18n";

export type RenderMarkdown = (
  markdown: string,
  el: HTMLElement,
) => void | Promise<void>;

interface NoteFormFieldBinding {
  readonly label: string;
  readonly minHeight?: number | undefined;
  readonly onBlur: (event: FocusEvent<NoteFormElement>) => void;
  readonly onChange: (value: string) => void;
  readonly onElement: (element: NoteFormElement | null) => void;
}

interface NoteFormFieldProps extends NoteFormFieldBinding {
  readonly id: string;
  readonly isMultiline: boolean;
  readonly value: string;
}

function NoteFormField({
  id,
  isMultiline,
  label,
  minHeight,
  onBlur,
  onChange,
  onElement,
  value,
}: NoteFormFieldProps): JSX.Element {
  return (
    <div className={noteFormClasses.field}>
      <label className={noteFormClasses.label} htmlFor={id}>
        {label}
      </label>
      {isMultiline ? (
        <textarea
          className={noteFormClasses.input}
          id={id}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          ref={(element) => onElement(element)}
          rows={3}
          style={
            minHeight === undefined
              ? undefined
              : { minHeight: `${minHeight}px` }
          }
          value={value}
        />
      ) : (
        <input
          className={noteFormClasses.input}
          id={id}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          ref={(element) => onElement(element)}
          type="text"
          value={value}
        />
      )}
    </div>
  );
}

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
  readonly label: string;
  readonly markdown: string;
  readonly onClick: (height: number) => void;
  readonly renderMarkdown: RenderMarkdown;
}

function NoteFormReadField({
  label,
  markdown,
  onClick,
  renderMarkdown,
}: NoteFormReadFieldProps): JSX.Element {
  return (
    <div className={noteFormClasses.field}>
      <label className={noteFormClasses.label}>{label}</label>
      <div
        onClick={(event) =>
          onClick(event.currentTarget.getBoundingClientRect().height)
        }
      >
        <RenderedMarkdown markdown={markdown} renderMarkdown={renderMarkdown} />
      </div>
    </div>
  );
}

interface NoteFormRowProps extends NoteFormFieldBinding {
  readonly editing: boolean;
  readonly id: string;
  readonly isMultiline: boolean;
  readonly onReadClick: (height: number) => void;
  readonly renderMarkdown: RenderMarkdown;
  readonly value: string;
}

export function NoteFormRow({
  editing,
  id,
  isMultiline,
  label,
  minHeight,
  onBlur,
  onChange,
  onElement,
  onReadClick,
  renderMarkdown,
  value,
}: NoteFormRowProps): JSX.Element {
  if (!editing) {
    return (
      <NoteFormReadField
        label={label}
        markdown={value}
        onClick={onReadClick}
        renderMarkdown={renderMarkdown}
      />
    );
  }
  return (
    <NoteFormField
      id={id}
      isMultiline={isMultiline}
      label={label}
      minHeight={minHeight}
      onBlur={onBlur}
      onChange={onChange}
      onElement={onElement}
      value={value}
    />
  );
}

interface NoteFormTagsRowProps {
  readonly editing: boolean;
  readonly onBlur: (event: FocusEvent<NoteFormElement>) => void;
  readonly onChange: (value: string) => void;
  readonly onElement: (element: NoteFormElement | null) => void;
  readonly onReadClick: () => void;
  readonly value: string;
}

export function NoteFormTagsRow({
  editing,
  onBlur,
  onChange,
  onElement,
  onReadClick,
  value,
}: NoteFormTagsRowProps): JSX.Element {
  if (!editing) {
    return (
      <div className={noteFormClasses.field}>
        <label className={noteFormClasses.label}>{t("noteForm.tags")}</label>
        <span className={noteFormClasses.readValue} onClick={onReadClick}>
          {value}
        </span>
      </div>
    );
  }
  return (
    <NoteFormField
      id="note-form-tags"
      isMultiline={false}
      label={t("noteForm.tags")}
      onBlur={onBlur}
      onChange={onChange}
      onElement={onElement}
      value={value}
    />
  );
}
