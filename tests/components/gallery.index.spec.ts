/**
 * The gallery index is the entry point of the published pages: it groups the
 * stories under readable titles, and every link opens the story it names.
 */
import { expect, test } from "@playwright/test";

test("given the index when opened then it groups stories under readable titles", async ({
  page,
}) => {
  // given
  const storyId = "sync-dialog/SyncDialog/RealPlan";
  const storyTitle = "Review — from the real planner";

  // when
  await page.goto("/");

  // then
  await expect(
    page.getByRole("heading", { name: "Sync dialog", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: storyTitle, exact: true }),
  ).toHaveAttribute("title", storyId);
});

test("given the index when a story link is followed then the story renders", async ({
  page,
}) => {
  // given
  await page.goto("/");

  // when
  await page
    .getByRole("link", { name: "Basic note — read view", exact: true })
    .click();

  // then
  await expect(page.locator(".note-form")).toBeVisible();
});
