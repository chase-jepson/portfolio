import type { Page } from '@playwright/test';

const SCRIPT_DELAY_MS = 300;
const SETTLE_MS = 500;

export async function delayScripts(page: Page) {
  await page.route('**/_astro/*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SCRIPT_DELAY_MS));
    await route.continue();
  });
}

export function layoutShift(page: Page): Promise<number> {
  return page.evaluate(
    (settleMs) =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            total += (entry as PerformanceEntry & { value: number }).value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(total), settleMs);
      }),
    SETTLE_MS,
  );
}
