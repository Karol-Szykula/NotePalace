import MarkdownIt from "markdown-it";
import TurndownService from "turndown";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { FieldMapping, FieldTarget } from "src/entities/field-mapping";
import { logger } from "src/services/logger";

/**
 * Anki fields are HTML, Obsidian files are markdown. Everything that has to
 * cross that line lives here, so a field is converted the same way whether it
 * is being written to the vault or shown in the notes preview.
 */
const markdownToHtmlConverter = new MarkdownIt({
  breaks: true,
  html: true,
});

export function markdownToHtml(markdown: string): string {
  return markdownToHtmlConverter.render(markdown).trimEnd();
}

function stripTrailingNewlines(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "\n") {
    end -= 1;
  }
  return value.slice(0, end);
}

function normalizeListItemContent(content: string): string {
  const withoutLeading = content.replace(/^\n+/, "");
  const trimmed = stripTrailingNewlines(withoutLeading);
  const withTrailing = withoutLeading.endsWith("\n") ? `${trimmed}\n` : trimmed;
  return withTrailing.replace(/\n/g, "\n  ");
}

function listItemPrefix(node: HTMLElement, marker: string): string {
  const parent = node.parentElement;
  if (parent?.nodeName !== "OL") {
    return `${marker} `;
  }
  const start = parent.getAttribute("start");
  const index = [...parent.children].indexOf(node);
  return `${start === null ? index + 1 : Number(start) + index}. `;
}

function listItemReplacement(
  content: string,
  node: HTMLElement,
  options: TurndownService.Options,
): string {
  const normalized = normalizeListItemContent(content);
  const prefix = listItemPrefix(node, options.bulletListMarker ?? "-");
  const trailing =
    node.nextSibling !== null && !/\n$/.test(normalized) ? "\n" : "";
  return prefix + normalized + trailing;
}

function createMarkdownConverter(): TurndownService {
  const converter = new TurndownService({
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    headingStyle: "atx",
  });
  converter.addRule("listItem", {
    filter: "li",
    replacement: listItemReplacement,
  });
  return converter;
}

const markdownConverter = createMarkdownConverter();

const ankiImageTagPattern = /<img(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const imageSourcePattern = /src\s*=\s*(["'])(.*?)\1/i;
const imageAltPattern = /alt\s*=\s*(["'])(.*?)\1/i;
const angleBracketPattern = /[<>]/g;
const imageTokenPrefix = "NOTEPALACEIMGBEGIN";
const imageTokenSuffix = "NOTEPALACEEND";
const htmlCommentPattern = /<!--[\s\S]*?-->/g;
const htmlBreakPattern = /<br\s*\/?>/gi;
const blockWrapperPattern = /<\/?(div|p)[^>]*>/gi;
const spanTagPattern = /<\/?span[^>]*>/gi;
const blankLineRunPattern = /\n{3,}/g;
const htmlTagPattern = /<[^<>]*>/g;

function imageTokenFor(index: number): string {
  return `${imageTokenPrefix}${index}${imageTokenSuffix}`;
}

function encodeAngleBrackets(source: string): string {
  return source.replace(angleBracketPattern, (char) =>
    char === "<" ? "%3C" : "%3E",
  );
}

function imageMarkdownFor(tag: string): string {
  const source = imageSourcePattern.exec(tag)?.[2] ?? "";
  const alt = imageAltPattern.exec(tag)?.[2] ?? "";
  return source === "" ? "" : `![${alt}](<${encodeAngleBrackets(source)}>)`;
}

function neutralizeImageTags(html: string): { html: string; images: string[] } {
  const images: string[] = [];
  const neutralized = html.replace(ankiImageTagPattern, (tag) => {
    const markdown = imageMarkdownFor(tag);
    if (markdown === "") {
      return "";
    }
    const token = imageTokenFor(images.length);
    images.push(markdown);
    return token;
  });
  return { html: neutralized, images };
}

function restoreImageTokens(markdown: string, images: string[]): string {
  return images.reduce(
    (restored, image, index) =>
      restored.replace(imageTokenFor(index), () => image),
    markdown,
  );
}

function trimLineEnds(markdown: string): string {
  return markdown
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");
}

function cleanConvertedMarkdown(markdown: string): string {
  return trimLineEnds(
    markdown
      .replace(htmlCommentPattern, "")
      .replace(htmlBreakPattern, "\n")
      .replace(blockWrapperPattern, "\n")
      .replace(spanTagPattern, "")
      .replace(blankLineRunPattern, "\n\n")
      .trim(),
  );
}

function normalizePreCode(container: HTMLElement): void {
  for (const pre of container.querySelectorAll("pre")) {
    const first = pre.firstElementChild;
    if (first === null) {
      continue;
    }
    while (pre.firstChild !== null && pre.firstChild !== first) {
      pre.removeChild(pre.firstChild);
    }
  }
}

function isList(element: Element): boolean {
  return element.tagName === "UL" || element.tagName === "OL";
}

// Anki writes a nested list as a sibling of the preceding `li`, not inside it.
function moveNestedList(list: Element): void {
  let lastItem: Element | null = null;
  for (const child of [...list.children]) {
    if (child.tagName === "LI") {
      lastItem = child;
      continue;
    }
    if (isList(child) && lastItem !== null) {
      lastItem.append(child);
    }
  }
}

// Anki wraps list item text in nested `div`s that would become empty bullets.
function unwrapTextWrappers(item: Element): void {
  for (const wrapper of [...item.querySelectorAll("div")]) {
    wrapper.replaceWith(
      document.createTextNode(" "),
      ...wrapper.childNodes,
      document.createTextNode(" "),
    );
  }
}

function removeTrailingBreaks(item: Element): void {
  while (item.lastChild !== null) {
    const last = item.lastChild;
    if (last.nodeName === "BR") {
      item.removeChild(last);
      continue;
    }
    if (last.nodeName === "#text" && (last.textContent ?? "").trim() === "") {
      item.removeChild(last);
      continue;
    }
    break;
  }
}

function normalizeNestedLists(container: HTMLElement): void {
  for (const list of container.querySelectorAll("ul, ol")) {
    moveNestedList(list);
  }
  for (const item of container.querySelectorAll("li")) {
    unwrapTextWrappers(item);
    removeTrailingBreaks(item);
  }
}

function normalizeAnkiHtml(html: string): string {
  const container = document.createElement("div");
  container.innerHTML = html;
  normalizePreCode(container);
  normalizeNestedLists(container);
  return container.innerHTML;
}

export function plainText(html: string): string {
  return html
    .replace(htmlCommentPattern, "")
    .replace(htmlBreakPattern, "\n")
    .replace(htmlTagPattern, "")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function convertHtml(html: string): string {
  try {
    return cleanConvertedMarkdown(
      markdownConverter.turndown(normalizeAnkiHtml(html)),
    );
  } catch (error) {
    logger.warn("field HTML conversion failed", error);
    return plainText(html);
  }
}

export function mappedFieldValue(
  note: AnkiNoteInfo,
  mapping: FieldMapping,
  target: FieldTarget,
): string {
  const field = Object.keys(mapping).find((name) => mapping[name] === target);
  const html = field ? (note.fields[field]?.value ?? "") : "";
  const neutralized = neutralizeImageTags(html);
  const markdown = convertHtml(neutralized.html);
  return restoreImageTokens(markdown, neutralized.images);
}
