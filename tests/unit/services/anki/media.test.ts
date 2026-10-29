/**
 * @jest-environment jsdom
 *
 * Reading a note's media from Anki: names in, bytes out, and a file above the
 * limit leaves the note untracked rather than read on every sync.
 */
import "obsidian-test-mocks/jest-setup";
import { Anki } from "src/services/anki/anki";
import { ankiMediaDigests } from "src/services/anki/media";
import { mediaHashMaxBytes } from "src/entities/media";
import { AnkiConnectMock } from "../../../mocks/anki-connect";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

function base64Of(size: number): string {
  return Buffer.alloc(size, 1).toString("base64");
}

test("given a file below the limit when fetched then its bytes come back", async () => {
  // given
  const encoded = base64Of(16);
  AnkiConnectMock.respondWith(encoded);

  // when
  const entries = await ankiMediaDigests({
    anki: new Anki(),
    digests: new Map(),
    encoded: new Map(),
    names: ["pic.png"],
  });

  // then
  expect(entries?.map((entry) => entry.name)).toEqual(["pic.png"]);
});

test("given a file exactly at the limit when fetched then it is still tracked", async () => {
  // given
  AnkiConnectMock.respondWith(base64Of(mediaHashMaxBytes));

  // when
  const entries = await ankiMediaDigests({
    anki: new Anki(),
    digests: new Map(),
    encoded: new Map(),
    names: ["edge.png"],
  });

  // then
  expect(entries).toHaveLength(1);
});

test("given a file above the limit when fetched then the note is not tracked", async () => {
  // given
  AnkiConnectMock.respondWith(base64Of(mediaHashMaxBytes + 1));

  // when
  const entries = await ankiMediaDigests({
    anki: new Anki(),
    digests: new Map(),
    encoded: new Map(),
    names: ["big.png"],
  });

  // then
  expect(entries).toBeNull();
});

test("given the same file twice in one run when fetched then Anki is asked once", async () => {
  // given
  AnkiConnectMock.respondWith(base64Of(16));
  const payloads = new Map<string, string | null>();
  const digests = new Map<string, string>();
  const lookup = {
    anki: new Anki(),
    digests,
    encoded: payloads,
    names: ["pic.png"],
  };

  // when
  await ankiMediaDigests(lookup);
  await ankiMediaDigests(lookup);

  // then
  expect(
    AnkiConnectMock.requests.filter(
      (request) => request.action === "retrieveMediaFile",
    ),
  ).toHaveLength(1);
});
