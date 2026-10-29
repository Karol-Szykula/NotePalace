/**
 * @jest-environment jsdom
 *
 * Enrolling joins the ledger without writing to either side. It still has to
 * record what the two sides agree on, or a later media change stays invisible
 * for a note that is never pushed.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { planSync } from "src/services/commands/sync";
import { syncedCleanRecord } from "src/services/notes/lifecycle";
import { combineMediaHash } from "src/services/notes/media-hash";
import { encodeBase64 } from "src/entities/media";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import { basicAnkiNote, respondWithDecks } from "./sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const noteId = 101;
const deckName = "Languages";
const filePath = "Languages/Q-101.md";
const attachmentPath = "Languages/attachments/pic.png";
const imageName = "pic.png";

function imageBytes(text: string): ArrayBuffer {
  return new Uint8Array([...text].map((character) => character.charCodeAt(0)))
    .buffer;
}

function noteWithImage() {
  return {
    ...basicAnkiNote(noteId, 100),
    fields: {
      Back: { value: "<p>A</p>" },
      Front: { value: `<p><img src="${imageName}"></p>` },
    },
  };
}

function blockWithImage(): string {
  return `\`\`\`note-form
{
"front": "![](<${imageName}>)",
"back": "A",
"tags": "",
"id": ${noteId}
}
\`\`\`
`;
}

async function vaultWithImage(bytes: string) {
  const vault = vaultWith({ [filePath]: blockWithImage() });
  await vault.createBinary(attachmentPath, imageBytes(bytes));
  return vault;
}

function answerAnki(ankiImage: string): void {
  respondWithDecks(
    { [deckName]: [noteWithImage()] },
    { [imageName]: encodeBase64(imageBytes(ankiImage)) },
  );
}

async function planWith(vaultImage: string, ankiImage: string) {
  answerAnki(ankiImage);
  return await planSync(
    new Anki(),
    await vaultWithImage(vaultImage),
    createSettings({}),
    jsonEngine,
  );
}

test("given two sides that carry the same image when enrolled then the record keeps its hash", async () => {
  // given
  const content = "image bytes";

  // when
  const plan = await planWith(content, content);

  // then
  expect(plan.enrollments).toHaveLength(1);
  expect(plan.enrollments[0]?.record.lastMediaHash).toBe(
    await combineMediaHash([{ bytes: imageBytes(content), name: imageName }]),
  );
});

test("given two sides that disagree about the image when enrolled then no hash is recorded", async () => {
  // given
  const vaultContent = "vault bytes";
  const ankiContent = "anki bytes";

  // when
  const plan = await planWith(vaultContent, ankiContent);

  // then
  expect(plan.enrollments).toHaveLength(1);
  expect(plan.enrollments[0]?.record.lastMediaHash).toBe("");
});

test("given a note whose media was never recorded when planned then Anki is not asked for the files", async () => {
  // given
  const content = "image bytes";
  answerAnki(content);
  const settings = createSettings({
    noteLifecycle: {
      [noteId]: syncedCleanRecord({
        deck: deckName,
        hash: "unrelated",
        mediaHash: "",
        mod: 100,
      }),
    },
  });

  // when
  await planSync(
    new Anki(),
    await vaultWithImage(content),
    settings,
    jsonEngine,
  );

  // then
  expect(
    AnkiConnectMock.requests.filter(
      (request) => request.action === "retrieveMediaFile",
    ),
  ).toHaveLength(0);
});

test("given a note whose media name has no file in the vault when planned twice then it is not pushed", async () => {
  // given
  const content = "image bytes";
  const settings = createSettings({});
  answerAnki(content);
  const first = await planSync(
    new Anki(),
    vaultWith({ [filePath]: blockWithImage() }),
    settings,
    jsonEngine,
  );
  for (const enrollment of first.enrollments) {
    settings.noteLifecycle[enrollment.noteId] = enrollment.record;
  }

  // when
  answerAnki(content);
  const second = await planSync(
    new Anki(),
    vaultWith({ [filePath]: blockWithImage() }),
    settings,
    jsonEngine,
  );

  // then
  expect(second.decks[0]?.pushes).toHaveLength(0);
});

test("given an enrolled note whose image was replaced when planned again then it is pushed", async () => {
  // given
  const before = "image bytes";
  const after = "replaced bytes";
  const settings = createSettings({});
  answerAnki(before);
  const first = await planSync(
    new Anki(),
    await vaultWithImage(before),
    settings,
    jsonEngine,
  );
  for (const enrollment of first.enrollments) {
    settings.noteLifecycle[enrollment.noteId] = enrollment.record;
  }

  // when
  answerAnki(before);
  const second = await planSync(
    new Anki(),
    await vaultWithImage(after),
    settings,
    jsonEngine,
  );

  // then
  expect(first.decks[0]?.pushes).toHaveLength(0);
  expect(second.decks[0]?.pushes).toHaveLength(1);
});
