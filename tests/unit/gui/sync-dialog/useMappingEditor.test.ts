/**
 * @jest-environment jsdom
 *
 * The mapping editor's dirty check: equal mappings in any key order are not
 * dirty, and any dropped or changed mapping is. The seed fills both sides with
 * what the screen showed at open.
 */
import "obsidian-test-mocks/jest-setup";
import { act, renderHook } from "@testing-library/react";
import type { FieldMapping } from "src/entities/field-mapping";
import {
  isMappingDirty,
  useMappingEditor,
} from "src/gui/sync-dialog/useMappingEditor";

describe("isMappingDirty", () => {
  test("given mappings equal to the saved ones in a different key order when dirty is checked then the editor is not dirty", () => {
    // given
    const saved: Record<string, FieldMapping> = {
      Back: { Back: "Back", Front: "Front" },
      Front: { Front: "Front" },
    };
    const mappings: Record<string, FieldMapping> = {
      Front: { Front: "Front" },
      Back: { Front: "Front", Back: "Back" },
    };

    // when
    const dirty = isMappingDirty(mappings, saved);

    // then
    expect(dirty).toBe(false);
  });

  test("given a changed target when dirty is checked then the editor is dirty", () => {
    // given
    const saved: Record<string, FieldMapping> = {
      Exotic: { Front: "Front" },
    };
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Front: "Skip" },
    };

    // when
    const dirty = isMappingDirty(mappings, saved);

    // then
    expect(dirty).toBe(true);
  });

  test("given a dropped field of a model when dirty is checked then the editor is dirty", () => {
    // given
    const saved: Record<string, FieldMapping> = {
      Exotic: { Back: "Back", Front: "Front" },
    };
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Front: "Front" },
    };

    // when
    const dirty = isMappingDirty(mappings, saved);

    // then
    expect(dirty).toBe(true);
  });

  test("given a dropped model when dirty is checked then the editor is dirty", () => {
    // given
    const saved: Record<string, FieldMapping> = {
      Exotic: { Front: "Front" },
      Basic: { Front: "Front" },
    };
    const mappings: Record<string, FieldMapping> = {
      Exotic: { Front: "Front" },
    };

    // when
    const dirty = isMappingDirty(mappings, saved);

    // then
    expect(dirty).toBe(true);
  });
});

describe("useMappingEditor", () => {
  test("given a seed when the editor seeds then both sides hold the seed and nothing is dirty", () => {
    // given
    const seed: Record<string, FieldMapping> = {
      Exotic: { Alpha: "Skip", Beta: "Skip" },
    };

    // when
    const { result } = renderHook(() => useMappingEditor(() => undefined));
    act(() => result.current.seed(seed));

    // then
    expect(result.current.mappings).toEqual(seed);
    expect(result.current.isDirty).toBe(false);
  });

  test("given edits since the seed when the editor seeds again then the seed replaces the edits", () => {
    // given
    const seed: Record<string, FieldMapping> = {
      Exotic: { Alpha: "Front", Beta: "Skip" },
    };

    // when
    const { result } = renderHook(() => useMappingEditor(() => undefined));
    act(() => {
      result.current.onMappingsChange({ Exotic: { Alpha: "Back" } });
      result.current.seed(seed);
    });

    // then
    expect(result.current.mappings).toEqual(seed);
    expect(result.current.isDirty).toBe(false);
  });
});
