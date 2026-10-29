/**
 * @jest-environment jsdom
 *
 * Collecting the files a note references: the deck folder is the first place to
 * look, the vault index is the fallback, and a file above the limit leaves the
 * note untracked instead of making every sync read it.
 */
import "obsidian-test-mocks/jest-setup";
import { mediaHashMaxBytes } from "src/entities/media";
import { mediaFilesByName, vaultMediaDigests } from "src/services/vault/media";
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
  const entries = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: ["pic.png"],
      vault,
    },
    new Map(),
  );

  // then
  expect(entries?.map((entry) => entry.name)).toEqual(["pic.png"]);
});

test("given a file outside the deck folder when collected then the index finds it", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  await vault.createBinary("Elsewhere/pic.png", bytesOf("pic"));
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: ["pic.png"],
      vault,
    },
    new Map(),
  );

  // then
  expect(entries?.map((entry) => entry.name)).toEqual(["pic.png"]);
});

test("given a name with no file anywhere when collected then the note is not tracked", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: ["missing.png"],
      vault,
    },
    new Map(),
  );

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
  const entries = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: ["big.png"],
      vault,
    },
    new Map(),
  );

  // then
  expect(entries).toBeNull();
});

test("given a note without media when collected then the result is empty, not unknown", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  const index = mediaFilesByName(vault);

  // when
  const entries = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: [],
      vault,
    },
    new Map(),
  );

  // then
  expect(entries).toEqual([]);
});

test("given the same file twice in one run when collected then it is read once", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x" });
  await vault.createBinary("Languages/attachments/pic.png", bytesOf("pic"));
  const index = mediaFilesByName(vault);
  const read = jest.spyOn(vault, "readBinary");
  const cache = new Map<string, string>();
  const lookup = {
    byName: index,
    folder: "Languages/attachments",
    names: ["pic.png"],
    vault,
  };

  // when
  await vaultMediaDigests(lookup, cache);
  await vaultMediaDigests(lookup, cache);

  // then
  expect(read).toHaveBeenCalledTimes(1);
});

test("given the same name in two decks when collected then each deck hashes its own file", async () => {
  // given
  const vault = vaultWith({ "Languages/Q.md": "x", "Math/Q.md": "x" });
  await vault.createBinary("Languages/attachments/pic.png", bytesOf("left"));
  await vault.createBinary("Math/attachments/pic.png", bytesOf("right"));
  const index = mediaFilesByName(vault);
  const cache = new Map<string, string>();

  // when
  const languages = await vaultMediaDigests(
    {
      byName: index,
      folder: "Languages/attachments",
      names: ["pic.png"],
      vault,
    },
    cache,
  );
  const math = await vaultMediaDigests(
    {
      byName: index,
      folder: "Math/attachments",
      names: ["pic.png"],
      vault,
    },
    cache,
  );

  // then
  expect(languages?.[0]?.digest).not.toBe(math?.[0]?.digest);
});
