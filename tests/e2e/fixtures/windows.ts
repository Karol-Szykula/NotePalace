import type { BrowserContext, Page } from "@playwright/test";

export const syncDialogSelector = ".notepalace-sync-dialog";

const pagesByContext = new WeakMap<BrowserContext, Map<string, Page>>();

export function cachedPageWith(anchor: Page, selector: string): Page | null {
  const page = pagesByContext.get(anchor.context())?.get(selector) ?? null;
  return page !== null && !page.isClosed() ? page : null;
}

export async function pageWith(
  anchor: Page,
  selector: string,
  timeoutMs: number,
): Promise<Page> {
  const cached = cachedPageWith(anchor, selector);
  if (cached !== null) {
    return cached;
  }
  const context = anchor.context();
  const waits: Array<Promise<Page | null>> = context.pages().map((page) =>
    page
      .waitForSelector(selector, { state: "attached", timeout: timeoutMs })
      .then(
        () => page,
        () => null,
      ),
  );
  waits.push(
    context.waitForEvent("page", { timeout: timeoutMs }).then(
      async (page) => {
        await page.waitForSelector(selector, {
          state: "attached",
          timeout: timeoutMs,
        });
        return page;
      },
      () => null,
    ),
  );
  const found = await firstPage(waits);
  if (found === null) {
    throw new Error(`no window holds ${selector} after ${String(timeoutMs)}ms`);
  }
  remember(anchor, selector, found);
  return found;
}

function remember(anchor: Page, selector: string, page: Page): void {
  const context = anchor.context();
  const pages = pagesByContext.get(context) ?? new Map<string, Page>();
  pages.set(selector, page);
  pagesByContext.set(context, pages);
}

function firstPage(waits: Array<Promise<Page | null>>): Promise<Page | null> {
  return new Promise((resolve) => {
    let pending = waits.length;
    let settled = false;
    for (const wait of waits) {
      void wait.then((page) => {
        if (settled) {
          return;
        }
        if (page !== null) {
          settled = true;
          resolve(page);
          return;
        }
        pending -= 1;
        if (pending === 0) {
          settled = true;
          resolve(null);
        }
      });
    }
  });
}
