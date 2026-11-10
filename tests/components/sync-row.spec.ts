/**
 * Pins the note row where the gallery can show it: the chips line up in one
 * column whether a row carries an action or not.
 */
import { expect, test } from "@playwright/test";

test("given rows with and without an action when mounted then their chips share a column", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/NoteRow";
  const rows = await mount(storyId);
  const chips = rows.locator("[role=group][aria-label]");

  // when
  const positions = await chips.evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().x)),
  );

  // then
  expect(positions).toHaveLength(4);
  expect(new Set(positions).size).toBe(1);
});

test("given chips whose labels differ in length when mounted then the chips are the same width", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/NoteRow";
  const rows = await mount(storyId);
  const chips = rows.locator("[role=group][aria-label]");

  // when
  const widths = await chips.evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().width)),
  );

  // then
  expect(widths).toHaveLength(4);
  expect(new Set(widths).size).toBe(1);
});

test("given sections with and without an action when mounted then their chips share a column", async ({
  mount,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/Controls";
  const rows = await mount(storyId);
  const chips = rows.locator("[role=group][aria-label]:visible");

  // when
  const positions = await chips.evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().x)),
  );

  // then
  expect(positions).toHaveLength(3);
  expect(new Set(positions).size).toBe(1);
});

for (const storyId of [
  "sync-dialog/SyncDialog/Controls",
  "sync-dialog/SyncDialog/Rows",
]) {
  test(`given the ${storyId} story when mounted then its body does not scroll`, async ({
    mount,
  }) => {
    // given
    const dialog = await mount(storyId);
    const body = dialog.locator(".notepalace-sync-dialog__body");

    // when
    const sizes = await body.evaluate((node) => ({
      client: node.clientHeight,
      scroll: node.scrollHeight,
    }));

    // then
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
  });
}
