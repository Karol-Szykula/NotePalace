/**
 * @jest-environment jsdom
 *
 * A file that grows past the limit in Anki cannot be compared any more. The
 * verdict is written back into the record, so the next run does not download
 * it again only to throw it away.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { applySync } from "src/services/commands/sync/apply";
import { planSync } from "src/services/commands/sync";
import { mediaHashMaxBytes } from "src/entities/media";
import { AnkiConnectMock } from "../../../mocks/anki-connect";
import { createSettings } from "../../../helpers/settings";
import { jsonEngine } from "../../../helpers/json-engine";
import { vaultWith } from "../../../helpers/vault-with";
import {
  basicAnkiNote,
  respondWithDecks,
} from "../../../helpers/sync-fixtures";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

const noteId = 101;
const deckName = "Languages";
const filePath = "Languages/Q-101.md";
const attachmentPath = "Languages/attachments/pic.png";
const imageName = "pic.png";

function bytesOf(text: string): ArrayBuffer {
  return new Uint8Array([...text].map((character) => character.charCodeAt(0)))
    .buffer;
}

function oversizedBase64(): string {
  return Buffer.alloc(mediaHashMaxBytes + 1, 1).toString("base64");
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

async function vaultWithImage(bytes: string) {
  const vault = vaultWith({
    [filePath]: `\`\`\`note-form
{
"front": "![](<${imageName}>)",
"back": "A",
"tags": "",
"id": ${noteId}
}
\`\`\`
`,
  });
  await vault.createBinary(attachmentPath, bytesOf(bytes));
  return vault;
}

function answerAnki(encoded: string): void {
  respondWithDecks({ [deckName]: [noteWithImage()] }, { [imageName]: encoded });
}

async function planAndApply(settings: ReturnType<typeof createSettings>) {
  const vault = await vaultWithImage("image bytes");
  const plan = await planSync(new Anki(), vault, settings, jsonEngine);
  await applySync(
    { anki: new Anki(), settings, vault, yaml: jsonEngine },
    plan,
  );
  return plan;
}

test("given Anki media that outgrew the limit when applied then the note stops tracking it", async () => {
  // given
  const settings = createSettings({});
  answerAnki(Buffer.from(bytesOf("image bytes")).toString("base64"));
  await planAndApply(settings);
  expect(settings.noteLifecycle[noteId]?.lastMediaHash).not.toBe("");

  // when
  answerAnki(oversizedBase64());
  const grown = await planAndApply(settings);

  // then
  expect(grown.untrackedMedia).toEqual([noteId]);
  expect(settings.noteLifecycle[noteId]?.lastMediaHash).toBe("");
});

test("given a note whose media is no longer tracked when planned then Anki is not asked again", async () => {
  // given
  const settings = createSettings({});
  answerAnki(Buffer.from(bytesOf("image bytes")).toString("base64"));
  await planAndApply(settings);
  answerAnki(oversizedBase64());
  await planAndApply(settings);

  // when
  const before = AnkiConnectMock.requests.length;
  answerAnki(oversizedBase64());
  await planSync(
    new Anki(),
    await vaultWithImage("image bytes"),
    settings,
    jsonEngine,
  );

  // then
  expect(
    AnkiConnectMock.requests
      .slice(before)
      .filter((request) => request.action === "retrieveMediaFile"),
  ).toHaveLength(0);
});
