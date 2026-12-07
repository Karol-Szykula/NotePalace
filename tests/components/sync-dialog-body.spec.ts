/**
 * Pins the review body's scrollbar gutter: the content keeps its width when a
 * long review makes the scrollbar appear.
 */
import { expect, test } from "@playwright/test";

test("given the review body when it overflows then the content keeps its width", async ({
  mount,
}) => {
  // given
  const root = await mount("sync-dialog/SyncDialog/Flow");
  const body = root.locator(".notepalace-sync-dialog__body");
  const before = await body.evaluate((node) => ({
    clientWidth: node.clientWidth,
    scrollbarGutter: getComputedStyle(node).scrollbarGutter,
  }));

  // when
  await body.evaluate((node) => {
    const filler = document.createElement("div");
    filler.style.height = "2000px";
    node.append(filler);
  });
  const after = await body.evaluate((node) => ({
    clientWidth: node.clientWidth,
    scrollHeight: node.scrollHeight,
  }));

  // then
  expect(before.scrollbarGutter).toBe("stable");
  expect(after.scrollHeight).toBeGreaterThan(0);
  expect(after.clientWidth).toBe(before.clientWidth);
});
