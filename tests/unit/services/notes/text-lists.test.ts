/**
 * @jest-environment jsdom
 *
 * Nested lists keep their hierarchy when an Anki field becomes Markdown and
 * when a note-form goes back to Anki.
 */
import "obsidian-test-mocks/jest-setup";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { mappedFieldValue, markdownToHtml } from "src/services/notes/text";

function noteWithBack(html: string): AnkiNoteInfo {
  return {
    cards: [7],
    fields: { Back: { value: html } },
    mod: 100,
    modelName: "Basic",
    noteId: 101,
    tags: [],
  };
}

function backValue(html: string): string {
  return mappedFieldValue(noteWithBack(html), { Back: "Back" }, "Back");
}

const reportedBack =
  "pomyśle, że:<br><ul><li>pierwszym naturalnym krokiem, który muszę wykonać, aby moja czynność się rozpoczęła<br></li><li><div><div>jakimś dodatkowym drobiazgiem</div></div></li><ul><li>np. kładzenie dłoni na blacie przed komputerem, po którym naturlanie przechodzi się do swojej czynności</li></ul></ul>";

test("given Anki's nested list HTML when mapped then the back keeps both levels", () => {
  // given
  const html = reportedBack;
  const expected = [
    "pomyśle, że:",
    "",
    "- pierwszym naturalnym krokiem, który muszę wykonać, aby moja czynność się rozpoczęła",
    "- jakimś dodatkowym drobiazgiem",
    "  - np. kładzenie dłoni na blacie przed komputerem, po którym naturlanie przechodzi się do swojej czynności",
  ].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given the reported back when pushed without edits then the list keeps its hierarchy", () => {
  // given
  const markdown = backValue(reportedBack);

  // when
  const restored = backValue(markdownToHtml(markdown));

  // then
  expect(restored).toBe(markdown);
});

test("given a valid nested list when mapped then the hierarchy survives", () => {
  // given
  const html = "<ul><li>first<ul><li>nested</li></ul></li><li>second</li></ul>";
  const expected = ["- first", "  - nested", "- second"].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a mixed nested list when mapped then each level keeps its list type", () => {
  // given
  const html = "<ol><li>one<ul><li>bullet</li></ul></li><li>two</li></ol>";
  const expected = ["1. one", "  - bullet", "2. two"].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a three-level list when mapped then every level keeps its place", () => {
  // given
  const html =
    "<ul><li>one<ul><li>two<ul><li>three</li></ul></li></ul></li></ul>";
  const expected = ["- one", "  - two", "    - three"].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given an image inside a list item when mapped then the image stays in the item", () => {
  // given
  const html = '<ul><li>see <img src="a.png"></li></ul>';
  const expected = "- see ![](<a.png>)";

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given inline code inside a list item when mapped then the code stays in the item", () => {
  // given
  const html = "<ul><li>run <code>npm test</code></li></ul>";
  const expected = "- run `npm test`";

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a code block inside a list item when mapped then the code content is not rewritten", () => {
  // given
  const html =
    "<ul><li>see<pre><code>* asterisk\n1. step</code></pre></li></ul>";
  const expected = [
    "- see",
    "",
    "  ```",
    "  * asterisk",
    "  1. step",
    "  ```",
  ].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a wrapper with a break and a nested div when mapped then both texts survive", () => {
  // given
  const html = "<ul><li><div>text<br><div>more</div></div></li></ul>";
  const expected = ["- text", "  more"].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given sibling div wrappers when mapped then the item keeps both texts", () => {
  // given
  const html = "<ul><li><div>first</div><div>second</div></li></ul>";
  const expected = "- first second";

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a wrapper with paragraphs when mapped then the paragraphs stay separate", () => {
  // given
  const html = "<ul><li><div><p>first</p><p>second</p></div></li></ul>";
  const expected = ["- first", "", "  second"].join("\n");

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given inline emphasis around a wrapper when mapped then the emphasis stays separate", () => {
  // given
  const html =
    "<ul><li><em>before</em><div>middle</div><em>after</em></li></ul>";
  const expected = "- _before_ middle _after_";

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given inline code around a wrapper when mapped then the code stays in the sentence", () => {
  // given
  const html = "<ul><li>before<div><code>middle</code></div>after</li></ul>";
  const expected = "- before `middle` after";

  // when
  const value = backValue(html);

  // then
  expect(value).toBe(expected);
});

test("given a nested list after a wrapper when mapped then it joins the previous item", () => {
  // given
  const html =
    "<ul><li>first</li><div>wrapper</div><ul><li>nested</li></ul></ul>";

  // when
  const value = backValue(html);

  // then
  expect(value).toContain("- first\n  - nested");
});

test("given a nested list before any item when mapped then its content survives", () => {
  // given
  const html = "<ul><ul><li>nested</li></ul><li>first</li></ul>";

  // when
  const value = backValue(html);

  // then
  expect(value).toContain("- nested");
  expect(value).toContain("- first");
});

test("given a two-space nested list when converted then the nested item is inside its parent", () => {
  // given
  const markdown = ["- first", "- second", "  - nested"].join("\n");

  // when
  const html = markdownToHtml(markdown);

  // then
  expect(html).toMatch(/<li>second\s*<ul>\s*<li>nested/);
});

test("given a tab-indented nested list when converted then the nested item is inside its parent", () => {
  // given
  const markdown = ["- first", "- second", "\t- nested"].join("\n");

  // when
  const html = markdownToHtml(markdown);

  // then
  expect(html).toMatch(/<li>second\s*<ul>\s*<li>nested/);
});

test("given a four-space nested list when converted then the nested item is inside its parent", () => {
  // given
  const markdown = ["- first", "- second", "    - nested"].join("\n");

  // when
  const html = markdownToHtml(markdown);

  // then
  expect(html).toMatch(/<li>second\s*<ul>\s*<li>nested/);
});

test("given a nested list when converted and mapped back then the hierarchy survives", () => {
  // given
  const markdown = ["- first", "- second", "  - nested"].join("\n");

  // when
  const restored = backValue(markdownToHtml(markdown));

  // then
  expect(restored).toContain("- second\n  - nested");
});

test("given an ordered list with a nested unordered list when converted then both types stay", () => {
  // given
  const markdown = ["1. one", "   - bullet", "2. two"].join("\n");

  // when
  const html = markdownToHtml(markdown);

  // then
  expect(html).toMatch(/<ol>[\s\S]*<li>one\s*<ul>\s*<li>bullet/);
});
