/**
 * @jest-environment jsdom
 *
 * The mapping screen lists every blocked model as an open accordion, with its
 * fields, samples and targets, and reports a target change upwards.
 */
import "obsidian-test-mocks/jest-setup";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FieldMapping } from "src/entities/field-mapping";
import {
  type SyncMappingModel,
  SyncMappingList,
} from "src/gui/sync-dialog/components/SyncMappingList";

const basic: SyncMappingModel = {
  count: 2,
  fields: ["Front", "Back"],
  id: "basic",
  modelName: "Basic (and reversed card)",
  sampleValues: { Back: "Paris", Front: "The capital of France" },
};

const cloze: SyncMappingModel = {
  count: 1,
  fields: ["Text"],
  id: "cloze",
  modelName: "Cloze",
  sampleValues: { Text: "The capital of France is a city." },
};

describe("SyncMappingList", () => {
  test("given a model with fields when rendered then its fields, samples and targets are shown", () => {
    // given
    const models = [basic];
    const mappings: Record<string, FieldMapping> = {};

    // when
    render(
      <SyncMappingList
        mappings={mappings}
        models={models}
        onMappingsChange={() => undefined}
      />,
    );

    // then
    expect(screen.getByText("Basic (and reversed card)")).toBeVisible();
    expect(screen.getByText("The capital of France")).toBeVisible();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
  });

  test("given a target changed when the select changes then the callback carries the next mappings", async () => {
    // given
    const user = userEvent.setup();
    const onMappingsChange = jest.fn();
    const models = [basic];

    render(
      <SyncMappingList
        mappings={{}}
        models={models}
        onMappingsChange={onMappingsChange}
      />,
    );
    const fronts = screen.getAllByRole("combobox")[0];
    if (fronts === undefined) {
      throw new Error("the front target is missing");
    }

    // when
    await user.selectOptions(fronts, "Back");

    // then
    expect(onMappingsChange).toHaveBeenCalledWith({
      "Basic (and reversed card)": { Back: "Skip", Front: "Back" },
    });
  });

  test("given two models when rendered then both accordions are open", () => {
    // given
    const models = [basic, cloze];

    // when
    render(
      <SyncMappingList
        mappings={{}}
        models={models}
        onMappingsChange={() => undefined}
      />,
    );

    // then
    const sections = screen.getAllByRole("group");
    expect(sections).toHaveLength(2);
    for (const section of sections) {
      expect(section).toHaveAttribute("open");
    }
  });
});
