import { MarkdownRenderChild, TFile } from "obsidian";
import type { MarkdownPostProcessorContext, Vault } from "obsidian";
import { createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { t } from "src/i18n";
import { BasicNoteForm } from "src/gui/note-form/BasicNoteForm";
import { ClozeNoteForm } from "src/gui/note-form/ClozeNoteForm";
import { bannerForStatus } from "src/gui/note-form/banners";
import { noteFormClasses } from "src/gui/note-form/classes";
import type { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import type { RenderMarkdown } from "src/gui/note-form/NoteFormFields";
import {
  countNoteFormBlocks,
  parseNoteForm,
} from "src/services/notes/document";
import { saveNoteFormEdit } from "src/gui/note-form/persister";
import { noteShapeFor, type NoteFormLayout } from "src/entities/note-shapes";
import type { NoteLifecycleStatus } from "src/services/notes/lifecycle";
import type { NoteFormData } from "src/entities/note-form-data";
import { obsidianYamlEngine, type YamlEngine } from "src/services/yaml-engine";

function mountNoteForm(el: HTMLElement, node: ReactNode): () => void {
  const root = createRoot(el);
  root.render(node);
  function unmountNoteForm(): void {
    root.unmount();
  }
  return unmountNoteForm;
}

export class NoteFormChild extends MarkdownRenderChild {
  private unmount: (() => void) | null = null;

  constructor(
    containerEl: HTMLElement,
    private readonly node: ReactNode,
  ) {
    super(containerEl);
  }

  override onload(): void {
    this.unmount = mountNoteForm(this.containerEl, this.node);
  }

  override onunload(): void {
    this.unmount?.();
    this.unmount = null;
  }
}

function componentForLayout(layout: NoteFormLayout) {
  return layout === "cloze" ? ClozeNoteForm : BasicNoteForm;
}

function renderFormError(el: HTMLElement, message: string): void {
  const error = document.createElement("div");
  error.className = noteFormClasses.error;
  error.textContent = message;
  el.appendChild(error);
}

async function blocksInFile(
  vault: Vault,
  sourcePath: string,
): Promise<number | null> {
  const file = vault.getAbstractFileByPath(sourcePath);
  if (!(file instanceof TFile)) {
    return 0;
  }
  try {
    return countNoteFormBlocks(await vault.cachedRead(file));
  } catch {
    return null;
  }
}

export type NoteStatusResolver = (
  noteId: number | undefined,
) => NoteLifecycleStatus | undefined;

export type NoteFormMarkdownRenderer = (
  markdown: string,
  el: HTMLElement,
  sourcePath: string,
) => void | Promise<void>;

function renderBanner(banner: string): ReactNode {
  return createElement("div", { className: noteFormClasses.banner }, banner);
}

export function createNoteFormHandler(
  vault: Vault,
  resolveStatus: NoteStatusResolver,
  renderMarkdown: NoteFormMarkdownRenderer,
  editorHost: NoteFormEditorHost,
  yaml: YamlEngine = obsidianYamlEngine,
) {
  function handleNoteForm(
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
  ): Promise<void> {
    return renderNoteForm(source, el, ctx);
  }

  async function renderNoteForm(
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
  ): Promise<void> {
    const blocks = await blocksInFile(vault, ctx.sourcePath);
    if (blocks === null) {
      renderFormError(el, t("noteForm.unreadableFile"));
      return;
    }
    if (blocks > 1) {
      renderFormError(el, t("noteForm.multipleBlocks", { count: blocks }));
      return;
    }
    const parsed = parseFormSource(source, el, yaml);
    if (!parsed) {
      return;
    }
    const handleSave = createSaveHandler({
      ctx,
      el,
      initialSource: source,
      vault,
      yaml,
    });
    const form = componentForLayout(noteShapeFor(parsed.model).layout);
    const banner = bannerForStatus(resolveStatus(parsed.id));
    const renderField: RenderMarkdown = (markdown, target) =>
      renderMarkdown(markdown, target, ctx.sourcePath);
    const formNode = createElement(form, {
      data: parsed,
      editorHost,
      formKey: ctx.sourcePath,
      onSave: handleSave,
      renderMarkdown: renderField,
    });
    const node =
      banner === undefined
        ? formNode
        : createElement("div", null, renderBanner(banner), formNode);
    ctx.addChild(new NoteFormChild(el, node));
  }
  return handleNoteForm;
}

function parseFormSource(
  source: string,
  el: HTMLElement,
  yaml: YamlEngine,
): NoteFormData | null {
  try {
    return parseNoteForm(source, yaml);
  } catch {
    renderFormError(el, t("noteForm.invalidBlock"));
    return null;
  }
}

interface SaveHandlerInput {
  ctx: MarkdownPostProcessorContext;
  el: HTMLElement;
  initialSource: string;
  vault: Vault;
  yaml: YamlEngine;
}

function createSaveHandler(
  input: SaveHandlerInput,
): (data: NoteFormData) => Promise<NoteFormData | null> {
  let savedSource = input.initialSource;
  return async (data: NoteFormData): Promise<NoteFormData | null> => {
    const next = await saveNoteFormEdit(
      {
        ctx: input.ctx,
        el: input.el,
        expectedSource: savedSource,
        vault: input.vault,
      },
      data,
      input.yaml,
    );
    if (next === null) {
      return null;
    }
    savedSource = next;
    return data;
  };
}
