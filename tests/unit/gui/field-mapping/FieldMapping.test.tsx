/**
 * @jest-environment jsdom
 *
 * The field mapping form preselects the pack of a built-in model and lets only
 * one Anki field claim one target.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { Anki } from "src/services/anki/anki";
import { FieldMapping } from "src/gui/field-mapping/FieldMapping";
import { t } from "src/i18n";
import { mappedFieldsPattern } from "@shared/utils/summary-patterns";
import { ankiResponder } from "../../../helpers/anki-responder";
import { required } from "../../../helpers/required";
import { AnkiConnectMock } from "../../../mocks/anki-connect";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const responder = ankiResponder();

const deckName = "Languages";
const noteId = 1111111111111;

const clozeNote: AnkiNoteInfo = {
  cards: [7],
  fields: {
    Extra: { value: "<p>Capital</p>" },
    Text: { value: "<p>Paris is {{c1::France}}</p>" },
  },
  mod: 100,
  modelName: "Cloze",
  noteId,
  tags: [],
};

const customModelNote: AnkiNoteInfo = {
  cards: [8],
  fields: {
    Answer: { value: "<p>A</p>" },
    Question: { value: "<p>Q</p>" },
  },
  mod: 100,
  modelName: "My Model",
  noteId,
  tags: [],
};

test("given a cloze deck when the fields page loads then preselects the pack mapping", async () => {
  // given
  responder.respondWith({
    decks: { [deckName]: [clozeNote.noteId] },
    notes: [clozeNote],
  });
  render(
    <FieldMapping
      anki={new Anki()}
      deckName={deckName}
      onMappingsChange={jest.fn()}
      savedMappings={{}}
    />,
  );
  // when
  await screen.findByText(mappedFieldsPattern);
  const selects = screen.getAllByRole("combobox") as HTMLSelectElement[];
  // then
  expect(selects.some((select) => select.value === "Extra")).toBe(true);
});

test("given two fields when both claim the same target then only the last keeps it", async () => {
  // given
  responder.respondWith({
    decks: { [deckName]: [customModelNote.noteId] },
    notes: [customModelNote],
  });
  render(
    <FieldMapping
      anki={new Anki()}
      deckName={deckName}
      onMappingsChange={jest.fn()}
      savedMappings={{}}
    />,
  );
  await screen.findByText(mappedFieldsPattern);
  const selects = screen.getAllByRole("combobox") as HTMLSelectElement[];
  const first = required(selects[0], "first field select");
  const second = required(selects[1], "second field select");
  const user = userEvent.setup();
  // when
  await user.selectOptions(first, "Front");
  await user.selectOptions(second, "Front");
  // then
  const fronts = selects.filter((select) => select.value === "Front");
  expect(fronts).toHaveLength(1);
  expect(required(fronts[0], "front holder")).toBe(second);
});

test("given Anki is unreachable when the field mapping opens then the page reports it", async () => {
  // given
  AnkiConnectMock.setConnectionDown(true);

  // when
  render(
    <FieldMapping
      anki={new Anki()}
      deckName={deckName}
      onMappingsChange={jest.fn()}
      savedMappings={{}}
    />,
  );
  const message = await screen.findByText(t("errors.ankiNotConnected"));

  // then
  expect(message).toBeInTheDocument();
});
