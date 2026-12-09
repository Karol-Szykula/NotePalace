/**
 * @jest-environment jsdom
 *
 * Field values convert HTML through Turndown, which needs window.
 */
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { mappedFieldValue, markdownToHtml } from "src/services/notes/text";

function noteWithFront(html: string): AnkiNoteInfo {
  return {
    cards: [7],
    fields: { Front: { value: html } },
    mod: 100,
    modelName: "Basic",
    noteId: 101,
    tags: [],
  };
}

function frontValue(html: string): string {
  return mappedFieldValue(noteWithFront(html), { Front: "Front" }, "Front");
}

describe("markdownToHtml", () => {
  test("given ordered and unordered lists when converted then each list keeps its items", () => {
    // given
    const markdown = [
      "1. Ordered lists keep their numbers.",
      "2. Unordered lists keep their bullets.",
      "",
      "- The first field becomes the front.",
      "- The second field becomes the back.",
    ].join("\n");

    // when
    const html = markdownToHtml(markdown);

    // then
    expect(html).toContain("<ol>");
    expect(html).toContain("<li>Ordered lists keep their numbers.</li>");
    expect(html).toContain("<li>Unordered lists keep their bullets.</li>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<li>The first field becomes the front.</li>");
    expect(html).toContain("<li>The second field becomes the back.</li>");
    expect(html.indexOf("</ol>")).toBeLessThan(html.indexOf("<ul>"));
  });

  test("given a single line break when converted then it becomes a break", () => {
    // given
    const markdown = "line1\nline2";

    // when
    const html = markdownToHtml(markdown);

    // then
    expect(html).toContain("<br");
  });

  test("given an Anki sound tag when converted then it stays intact", () => {
    // given
    const markdown = "A [sound:answer.mp3] B";

    // when
    const html = markdownToHtml(markdown);

    // then
    expect(html).toContain("[sound:answer.mp3]");
  });

  test("given markdown lists when converted and mapped back then the content survives", () => {
    // given
    const markdown = [
      "1. Ordered lists keep their numbers.",
      "2. Unordered lists keep their bullets.",
      "",
      "- The first field becomes the front.",
      "- The second field becomes the back.",
    ].join("\n");

    // when
    const html = markdownToHtml(markdown);
    const restored = mappedFieldValue(
      {
        cards: [7],
        fields: { Back: { value: html } },
        mod: 100,
        modelName: "Basic",
        noteId: 101,
        tags: [],
      },
      { Back: "Back" },
      "Back",
    );

    // then
    expect(restored).toBe(markdown);
  });
});

describe("mappedFieldValue", () => {
  test("given a field with an image when mapped then returns markdown without an img tag", () => {
    // given
    const html = '<p>Heart <img src="a.png"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("Heart ![](<a.png>)");
    expect(value).not.toContain("<img");
  });

  test("given an image with alt text when mapped then keeps the alt", () => {
    // given
    const html = '<p><img src="a.png" alt="A heart"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![A heart](<a.png>)");
  });

  test("given a single-quoted image when mapped then keeps it", () => {
    // given
    const html = "<p><img src='a.png'></p>";

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![](<a.png>)");
  });

  test("given a filename with a space when mapped then keeps it resolvable", () => {
    // given
    const html = '<p><img src="my image.png"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![](<my image.png>)");
  });

  test("given a filename with a dollar sign when mapped then keeps it literally", () => {
    // given
    const html = '<p><img src="a$&b.png"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![](<a$&b.png>)");
  });

  test("given an alt containing an angle bracket when mapped then keeps the tag intact", () => {
    // given
    const html = '<p><img src="a.png" alt="a > b"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![a > b](<a.png>)");
  });

  test("given a source containing an angle bracket when mapped then encodes it", () => {
    // given
    const html = '<p><img src="a>b.png"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![](<a%3Eb.png>)");
  });

  test("given a pre block with whitespace before code when mapped then the code text survives", () => {
    // given
    const html = "<pre>\n   <code>const answer = 42;</code></pre>";

    // when
    const value = frontValue(html);

    // then
    expect(value).toContain("const answer = 42;");
    expect(value).not.toContain("<pre");
  });

  test("given a pre block with a comment before code when mapped then the code text survives", () => {
    // given
    const html = "<pre><!-- note --><code>const answer = 42;</code></pre>";

    // when
    const value = frontValue(html);

    // then
    expect(value).toContain("const answer = 42;");
    expect(value).not.toContain("<pre");
  });

  test("given the converter throws when mapped then the field falls back to text", async () => {
    // given
    jest.resetModules();
    jest.doMock("turndown", () => ({
      __esModule: true,
      default: class BrokenTurndown {
        addRule(): void {}
        turndown(): string {
          throw new Error("converter failed");
        }
      },
    }));
    const { mappedFieldValue: mappedWithBrokenConverter } =
      await import("src/services/notes/text");
    const note = noteWithFront("<p>Heart</p>");

    // when
    const value = mappedWithBrokenConverter(note, { Front: "Front" }, "Front");

    // then
    expect(value).toBe("Heart");
  });

  test("given a remote image when mapped then keeps it as a markdown image", () => {
    // given
    const html = '<p><img src="https://example.com/a.png"></p>';

    // when
    const value = frontValue(html);

    // then
    expect(value).toBe("![](<https://example.com/a.png>)");
    expect(value).not.toContain("<img");
  });
});
