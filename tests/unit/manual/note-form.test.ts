/**
 * The manual note-form mirror accepts a block without an id, so the export
 * fixture can seed an unexported vault note, and still round-trips an id.
 */
import {
  noteFileName,
  parseNoteForms,
  serializeNoteForm,
} from "../../manual/lib/note-form";

test("given an unexported form when serialized then parsed then the id stays absent", () => {
  // given
  const form = {
    back: "A",
    front: "Q",
    model: "Basic",
    tags: "manual",
  };

  // when
  const parsed = parseNoteForms(serializeNoteForm(form));

  // then
  expect(parsed[0]?.id).toBeUndefined();
  expect(parsed[0]).toMatchObject(form);
});

test("given a form with an id when serialized then parsed then the id round-trips", () => {
  // given
  const form = {
    back: "A",
    front: "Q",
    id: 42,
    model: "Basic",
    tags: "manual",
  };

  // when
  const parsed = parseNoteForms(serializeNoteForm(form));

  // then
  expect(parsed[0]?.id).toBe(42);
});

test("given a front without an id when naming then the file has no id suffix", () => {
  // when
  const fileName = noteFileName("Q", undefined);

  // then
  expect(fileName).toBe("Q.md");
});

test("given a front with an id when naming then the file keeps the id suffix", () => {
  // when
  const fileName = noteFileName("Q", 42);

  // then
  expect(fileName).toBe("Q-42.md");
});
