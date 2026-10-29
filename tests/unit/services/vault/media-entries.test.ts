/**
 * @jest-environment jsdom
 *
 * Collecting the files a note references: the deck folder is the first place to
 * look, the vault index is the fallback, and a file above the limit leaves the
 * note untracked instead of making every sync read it.
 */
import "obsidian-test-mocks/jest-setup";
import { mediaHashMaxBytes } from "src/entities/media";
import { mediaFilesByName, vaultMediaEntries } from "src/services/vault/media";
import { vaultWith } from "../../../helpers/vault-with";

function bytesOf(text: string): ArrayBuffer {
  return new Uint8Array([...text].map((character) => character.charCodeAt(0)))
    .buffer;
}

test("given a file in the deck folder when collected then it is read from there", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  await vault.createBinary("Languages/attachments/pic.png", bytesOf("pic"));
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaEntries({
    byName: index,
    folder: "Languages/attachments",
    names: ["pic.png"],
    vault,
  });

  // then
  expect(entries?.map((entry) => entry.name)).toEqual(["pic.png"]);
});

test("given a file outside the deck folder when collected then the index finds it", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  await vault.createBinary("Elsewhere/pic.png", bytesOf("pic"));
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaEntries({
    byName: index,
    folder: "Languages/attachments",
    names: ["pic.png"],
    vault,
  });

  // then
  expect(entries?.map((entry) => entry.name)).toEqual(["pic.png"]);
});

test("given a name with no file anywhere when collected then the note is not tracked", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaEntries({
    byName: index,
    folder: "Languages/attachments",
    names: ["missing.png"],
    vault,
  });

  // then
  expect(entries).toBeNull();
});

test("given a file above the limit when collected then the note is not tracked", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  await vault.createBinary(
    "Languages/attachments/big.png",
    new ArrayBuffer(mediaHashMaxBytes + 1),
  );
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaEntries({
    byName: index,
    folder: "Languages/attachments",
    names: ["big.png"],
    vault,
  });

  // then
  expect(entries).toBeNull();
});

test("given a note without media when collected then the result is empty, not unknown", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaEntries({
    byName: index,
    folder: "Languages/attachments",
    names: [],
    vault,
  });

  // then
  expect(entries).toEqual([]);
});
