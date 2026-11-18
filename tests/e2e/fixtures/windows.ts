import type { Page } from "@playwright/test";
import { setTimeout as sleep } from "node:timers/promises";

const pollMs = 100;

export const syncDialogSelector = ".notepalace-sync-dialog";

export async function findPageWith(
  anchor: Page,
  selector: string,
): Promise<Page | null> {
  for (const page of anchor.context().pages()) {
    const count = await page
      .locator(selector)
      .count()
      .catch(() => 0);
    if (count > 0) {
      return page;
    }
  }
  return null;
}

export async function pageWith(
  anchor: Page,
  selector: string,
  timeoutMs: number,
): Promise<Page> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await findPageWith(anchor, selector);
    if (found !== null) {
      return found;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `no window holds ${selector} after ${String(timeoutMs)}ms`,
      );
    }
    await sleep(pollMs);
  }
}
