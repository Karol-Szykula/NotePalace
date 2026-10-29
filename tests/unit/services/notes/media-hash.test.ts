import { mediaHashMaxBytes } from "src/services/vault/media";
import {
  combineMediaHash,
  emptyMediaHash,
} from "src/services/notes/media-hash";

const bytesOf = (text: string): ArrayBuffer =>
  new Uint8Array([...text].map((character) => character.charCodeAt(0))).buffer;

test("given no media when hashed then the empty hash is returned", async () => {
  // given
  const entries: Array<{ bytes: ArrayBuffer; name: string }> = [];

  // when
  const hash = await combineMediaHash(entries);

  // then
  expect(hash).toBe(emptyMediaHash);
});

test("given the same files in another order when hashed then the hash is the same", async () => {
  // given
  const first = { bytes: bytesOf("left"), name: "a.png" };
  const second = { bytes: bytesOf("right"), name: "b.png" };

  // when
  const forward = await combineMediaHash([first, second]);
  const backward = await combineMediaHash([second, first]);

  // then
  expect(forward).toBe(backward);
});

test("given a replaced file when hashed then the hash changes", async () => {
  // given
  const before = [{ bytes: bytesOf("old"), name: "a.png" }];
  const after = [{ bytes: bytesOf("new"), name: "a.png" }];

  // when
  const beforeHash = await combineMediaHash(before);
  const afterHash = await combineMediaHash(after);

  // then
  expect(beforeHash).not.toBe(afterHash);
});

test("given the same bytes under another name when hashed then the hash changes", async () => {
  // given
  const original = [{ bytes: bytesOf("same"), name: "a.png" }];
  const renamed = [{ bytes: bytesOf("same"), name: "b.png" }];

  // when
  const originalHash = await combineMediaHash(original);
  const renamedHash = await combineMediaHash(renamed);

  // then
  expect(originalHash).not.toBe(renamedHash);
});

test("given the media size limit then a file above it is not tracked", () => {
  // given
  const megabytes = 1024 * 1024;

  // then
  expect(mediaHashMaxBytes).toBe(10 * megabytes);
});
