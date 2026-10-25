/**
 * @jest-environment jsdom
 *
 * Contract: the preview warnings name what the vault scan found, and stay
 * empty when it found nothing.
 */
import "obsidian-test-mocks/jest-setup";
import { plural, t } from "src/i18n";
import {
  duplicateNoteIdsWarning,
  invalidFilesWarning,
} from "src/gui/note-transfer-wizard/shared/utils/preview";

describe("duplicateNoteIdsWarning", () => {
  test("given no duplicates when asked then nothing is shown", () => {
    // given
    const duplicates: {
      noteId: number;
      occurrences: number;
      paths: string[];
    }[] = [];

    // when
    const warning = duplicateNoteIdsWarning(duplicates);

    // then
    expect(warning).toBeUndefined();
  });

  test("given two duplicated ids when asked then both are named", () => {
    // given
    const duplicates = [
      { noteId: 101, occurrences: 2, paths: ["A.md", "B.md"] },
      { noteId: 102, occurrences: 3, paths: ["C.md", "D.md", "E.md"] },
    ];

    // when
    const warning = duplicateNoteIdsWarning(duplicates);

    // then
    expect(warning).toBe(
      plural("preview.duplicateWarning", 2, { ids: "101, 102" }),
    );
  });
});

describe("invalidFilesWarning", () => {
  test("given no invalid file when asked then nothing is shown", () => {
    // given
    const invalidFiles: { blocks: number; path: string }[] = [];

    // when
    const warning = invalidFilesWarning(invalidFiles);

    // then
    expect(warning).toBeUndefined();
  });

  test("given a file with three blocks when asked then it is named with its block count", () => {
    // given
    const invalidFiles = [{ blocks: 3, path: "Languages/Shared.md" }];

    // when
    const warning = invalidFilesWarning(invalidFiles);

    // then
    expect(warning).toBe(
      plural("preview.invalidFilesWarning", 1, {
        files: t("preview.invalidFileDetail", {
          blocks: 3,
          path: "Languages/Shared.md",
        }),
      }),
    );
  });
});
