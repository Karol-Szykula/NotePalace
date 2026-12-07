/**
 * Pins the section header in the gallery: the action sits in the header,
 * pressing it does not fold the section, the header outside it does, and every
 * top-level header shares a height.
 */
import { expect, test } from "@playwright/test";

const storyId = "sync-dialog/SectionAction";

test("given sections with and without a header action when mounted then their headers share a height", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const headers = root.locator("summary");

  // when
  const heights = await headers.evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().height)),
  );

  // then
  expect(heights).toHaveLength(2);
  expect(new Set(heights).size).toBe(1);
});

test("given the open section when the header action is pressed then the section stays open", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const section = root.locator("details").filter({ hasText: "Needs mapping" });
  const button = section
    .locator("summary")
    .getByRole("button", { name: "Map fields" });

  // when
  await button.click();

  // then
  await expect(section).toHaveAttribute("open", "");
});

test("given the open section when the header action is pressed with Enter then the section stays open", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const section = root.locator("details").filter({ hasText: "Needs mapping" });
  const button = section
    .locator("summary")
    .getByRole("button", { name: "Map fields" });

  // when
  await button.press("Enter");

  // then
  await expect(section).toHaveAttribute("open", "");
});

test("given the folded section when the header action is pressed with Space then the section stays folded", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const section = root.locator("details").filter({ hasText: "Needs mapping" });
  const header = section.locator("summary");
  const button = header.getByRole("button", { name: "Map fields" });
  await header.getByText("Needs mapping", { exact: true }).click();
  await expect(section).not.toHaveAttribute("open", "");

  // when
  await button.press("Space");

  // then
  await expect(section).not.toHaveAttribute("open", "");
});

test("given the folded section when the header action is pressed then the section stays folded", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const section = root.locator("details").filter({ hasText: "Needs mapping" });
  const header = section.locator("summary");
  const button = header.getByRole("button", { name: "Map fields" });
  await header.getByText("Needs mapping", { exact: true }).click();
  await expect(section).not.toHaveAttribute("open", "");

  // when
  await button.click();

  // then
  await expect(section).not.toHaveAttribute("open", "");
});

test("given the open section when the header outside the action is clicked then it toggles", async ({
  mount,
}) => {
  // given
  const root = await mount(storyId);
  const section = root.locator("details").filter({ hasText: "Needs mapping" });
  const title = section
    .locator("summary")
    .getByText("Needs mapping", { exact: true });
  await expect(section).toHaveAttribute("open", "");

  // when
  await title.click();

  // then
  await expect(section).not.toHaveAttribute("open", "");

  // when
  await title.click();

  // then
  await expect(section).toHaveAttribute("open", "");
});
