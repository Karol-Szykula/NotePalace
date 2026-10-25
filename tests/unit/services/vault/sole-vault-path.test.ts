/**
 * @jest-environment jsdom
 *
 * Contract: only an id that the index holds exactly once has a sole vault
 * path; a missing or duplicated id stays unresolved.
 */
import "obsidian-test-mocks/jest-setup";
import { soleVaultPath } from "src/services/vault/vault";
import { vaultIndex } from "../../../helpers/vault-index";

describe("soleVaultPath", () => {
  const noteId = 101;
  const path = "Languages/Q-101.md";

  test("given an id that is not in the index when the sole path is asked then nothing is returned", () => {
    // given
    const index = vaultIndex();

    // when
    const result = soleVaultPath(index, noteId);

    // then
    expect(result).toBeUndefined();
  });

  test("given an id in one file when the sole path is asked then that path is returned", () => {
    // given
    const index = vaultIndex({ [noteId]: path });

    // when
    const result = soleVaultPath(index, noteId);

    // then
    expect(result).toBe(path);
  });

  test("given an id in two files when the sole path is asked then nothing is returned", () => {
    // given
    const index = vaultIndex({
      [noteId]: [path, "Languages/Copy-101.md"],
    });

    // when
    const result = soleVaultPath(index, noteId);

    // then
    expect(result).toBeUndefined();
  });
});
