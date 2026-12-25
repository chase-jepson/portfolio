import { expect, test, type Page } from '@playwright/test';
import { DEMO_TABS, type DemoTabId } from '../../src/demos/landrace/report/ReportTabs';

const TAB_IDS = DEMO_TABS.map((t) => t.id);
const WIDTHS = [320, 360, 390, 430, 639, 640, 767, 768, 960, 1024, 1440];

async function openReport(page: Page): Promise<void> {
  await page.goto('/demos/landrace/');
  await page.locator('main[data-ready="true"]').waitFor();
  await page.getByTestId('pick-store-01').click();
  await page.getByTestId('skip-to-report').click();
  await expect(page.getByTestId('paid-report-view')).toBeVisible();
}

async function openTab(page: Page, id: DemoTabId): Promise<void> {
  await page.getByTestId(`tab-${id}`).click();
  await expect(page.getByTestId(`tab-${id}`)).toHaveAttribute('aria-selected', 'true');
}

const panelTop = (page: Page) => page.getByRole('tabpanel').evaluate((el) => el.getBoundingClientRect().top);
const tabBarBottom = (page: Page) =>
  page.getByTestId('sticky-tabbar').evaluate((el) => el.getBoundingClientRect().bottom);

test.beforeEach(() => {
  test.skip(test.info().project.name !== 'laptop', 'sets its own viewport sizes');
});

test('no tab scrolls the page sideways, and no gauge labels touch, from 320 to 1440 px', async ({ page }) => {
  await openReport(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    for (const id of TAB_IDS) {
      await openTab(page, id);
      const found = await page.evaluate(() => {
        const box = (testId: string) =>
          [...document.querySelectorAll(`[data-testid="${testId}"]`)].map((el) => el.getBoundingClientRect());
        const best = box('score-gauge-label-best');
        const touching = box('score-gauge-label-median').filter((m, i) => {
          const b = best[i];
          return b && m.right > b.left && b.right > m.left && m.bottom > b.top && b.bottom > m.top;
        });
        return { pageWidth: document.documentElement.scrollWidth, touching: touching.length };
      });
      expect.soft(found, `${id} at ${width}px`).toEqual({ pageWidth: width, touching: 0 });
    }
  }
});

test('a tab opened from far down the page starts at its top and keeps focus', async ({ page }) => {
  await openReport(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await openTab(page, 'leaderboard');
  const top = await panelTop(page);
  expect(top).toBeGreaterThanOrEqual(await tabBarBottom(page));
  expect(top).toBeLessThan(120);
  await expect(page.getByTestId('tab-leaderboard')).toBeFocused();
});

test('the button that opens the plan moves focus to the plan before the next paint', async ({ page }) => {
  await openReport(page);
  const button = page.getByTestId('action-plan-callout').getByRole('button');
  const firstFrame = await button.evaluate(
    (el: HTMLElement) =>
      new Promise<{ focused: string | null; panelTop: number }>((resolve) => {
        el.scrollIntoView();
        el.click();
        requestAnimationFrame(() =>
          resolve({
            focused: document.activeElement?.getAttribute('role') ?? null,
            panelTop: document.querySelector('[role="tabpanel"]')?.getBoundingClientRect().top ?? -1,
          }),
        );
      }),
  );
  expect(firstFrame.focused).toBe('tabpanel');
  expect(firstFrame.panelTop).toBeGreaterThanOrEqual(await tabBarBottom(page));
  await expect(page.getByTestId('tab-improvements')).toHaveAttribute('aria-selected', 'true');
});

test('the leaderboard header sticks right under the tab bar', async ({ page }) => {
  await openReport(page);
  await openTab(page, 'leaderboard');
  await page.getByTestId('expand-store-08').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 300));
  const header = await page.locator('thead').first().evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(header - (await tabBarBottom(page)))).toBeLessThanOrEqual(1);
});

test('no colored edge shows beside the stuck header while the first row scrolls under it', async ({ page }) => {
  await openReport(page);
  await openTab(page, 'leaderboard');
  const table = page.locator('table').first();
  await table.evaluate((el) => {
    const row = el.querySelector('tbody tr')!.getBoundingClientRect();
    const head = el.querySelector('thead')!.getBoundingClientRect();
    const tabBar = document.querySelector('[data-testid="sticky-tabbar"]')!.getBoundingClientRect();
    window.scrollBy(0, row.top + row.height / 2 - tabBar.height - head.height / 2);
  });
  const head = (await table.locator('thead').boundingBox())!;
  const firstRow = (await page.locator('tr[data-rank="1"]').boundingBox())!;
  expect(Math.abs(head.y - (await tabBarBottom(page)))).toBeLessThanOrEqual(1);
  expect(firstRow.y).toBeLessThan(head.y);
  const strip = await page.screenshot({ clip: { x: head.x - 4, y: head.y, width: 8, height: head.height } });
  const mintPixels = await page.evaluate(async (base64) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    canvas.drawImage(image, 0, 0);
    const { data } = canvas.getImageData(0, 0, image.width, image.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > 90 && data[i + 1]! > data[i]! * 1.5) count += 1;
    return count;
  }, strip.toString('base64'));
  expect(mintPixels).toBe(0);
  await expect(page.locator('tr[data-rank="1"] td').first()).toHaveCSS('box-shadow', /rgb\(77, 255, 187\) 2px 0px 0px 0px inset/);
});

test('the download button on the price review says how many SKUs, and claims nothing about the live product', async ({ page }) => {
  await openReport(page);
  await openTab(page, 'pricing');
  const card = page.getByTestId('improvement-card');
  const [, skus] = /^Review (\d+) SKUs priced/.exec(await card.getByRole('heading').innerText())!;
  await card.getByRole('button', { name: 'Download affected SKUs (CSV)' }).click();
  await expect(card.getByRole('status')).toHaveText(
    `A CSV of the ${skus} affected SKUs would download here. Downloads are off in this demo.`,
  );
});
