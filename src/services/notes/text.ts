import * as showdown from "showdown";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import type { FieldMapping, FieldTarget } from "src/entities/field-mapping";

/**
 * Anki fields are HTML, Obsidian files are markdown. Everything that has to
 * cross that line lives here, so a field is converted the same way whether it
 * is being written to the vault or shown in the notes preview.
 */
const markdownConverter = new showdown.Converter();
const markdownToHtmlConverter = new showdown.Converter({
  simpleLineBreaks: true,
});

export function markdownToHtml(markdown: string): string {
  return markdownToHtmlConverter.makeHtml(markdown);
}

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
const escapedListMarkerPattern = /^( *)\\- /gm;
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

function cleanConvertedMarkdown(markdown: string): string {
  return markdown
    .replace(htmlCommentPattern, "")
    .replace(htmlBreakPattern, "\n")
    .replace(blockWrapperPattern, "\n")
    .replace(spanTagPattern, "")
    .replace(escapedListMarkerPattern, listMarkerFor)
    .replace(blankLineRunPattern, "\n\n")
    .trim();
}

function listMarkerFor(indent: string): string {
  return indent.length <= 1 ? "- " : `${indent}- `;
}

function normalizePreCode(html: string): string {
  const container = document.createElement("div");
  container.innerHTML = html;
  for (const pre of container.querySelectorAll("pre")) {
    const first = pre.firstElementChild;
    if (first === null) {
      continue;
    }
    while (pre.firstChild !== null && pre.firstChild !== first) {
      pre.removeChild(pre.firstChild);
    }
  }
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
      markdownConverter.makeMarkdown(normalizePreCode(html)),
    );
  } catch {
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
