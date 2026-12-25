import { expect, test, type Locator, type Page } from '@playwright/test';
import { SOURCE_LABELS } from '../../src/demos/landrace/fixture/types';
import { DEMO_TABS } from '../../src/demos/landrace/report/ReportTabs';
import { selectCohort } from '../../src/demos/landrace/score/cohort';
import { buildScrapePayload } from '../../src/demos/landrace/score/scrape-payload';
import {
  PICKER_TITLE, READY_MS, announcer, box, expectFastOn4G, h1, holdData, market, nameOf, only, openScanInHost, pickButton,
  recordAnnouncements, shiftTotal, waitReady, watchLayoutShift, type Scope,
} from './landrace-tools';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/landrace/';
const MENUS = 10;
const RUN_MS = 10_000;
const FULL_SCAN_MS = 6000;
const summaryFor = (id: string) => {
  const products = selectCohort(market, id).reduce((sum, store) => sum + store.scrape.totalProducts, 0);
  return `Read ${MENUS} menus near ${nameOf(id)} · ${products} products`;
};

const TAB_MARKERS: Record<(typeof DEMO_TABS)[number]['id'], string> = {
  summary: '[data-testid="action-plan-callout"]',
  leaderboard: 'tr[data-rank="1"]',
  pricing: '[data-dimension-key="menu_prices"]',
  descriptions: '[data-dimension-key="descriptions_and_photos"]',
  freshness: '[data-dimension-key="menu_freshness"]',
  improvements: '[data-testid="improvements-list"]',
};

const reportTitle = (scope: Scope) => scope.getByTestId('paid-report-view').getByRole('heading', { level: 1 });
const summary = (scope: Scope) => scope.getByTestId('scrape-summary');

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
});
test.afterEach(() => expect(problems).toEqual([]));

async function openDemo(page: Page): Promise<void> {
  await page.goto(DEMO);
  await waitReady(page);
}

async function skipTo(scope: Scope, id: string): Promise<void> {
  await pickButton(scope, id).click();
  await scope.getByTestId('skip-to-report').click();
  await expect(reportTitle(scope)).toHaveText(nameOf(id));
}

test('nothing shifts from the load to the scan, in the shortest frame and the tallest', async ({ page }) => {
  only('laptop');
  await delayScripts(page);
  for (const height of [480, 760]) {
    await page.setViewportSize({ width: 1038, height });
    await openDemo(page);
    expect(await layoutShift(page), `load at ${height}px`).toBe(0);
    await pickButton(page, 'store-01').click();
    await page.locator('[data-scrape-row]').first().waitFor();
    await watchLayoutShift(page);
    await page.waitForTimeout(500);
    expect(await shiftTotal(page), `scan at ${height}px`).toBe(0);
  }
});

test('pick a dispensary; the scrape runs and completes', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await watchLayoutShift(page);
  await pickButton(page, 'store-01').click();

  const menus = page.getByTestId('scrape-menu');
  await expect(menus).toHaveCount(MENUS);
  const labels = await menus.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  expect(labels).toEqual(
    selectCohort(market, 'store-01').map(
      (s) => `${s.name} · ${SOURCE_LABELS[s.scrape.platform]} · ${s.scrape.totalProducts} products`,
    ),
  );
  await expect(page.getByTestId('scan-step')).toHaveText(/^Reading menu \d+ of 10$/);
  await expect.poll(() => page.locator('[data-scrape-row]').count()).toBeGreaterThan(40);
  const { competitors } = buildScrapePayload(market, 'store-01');
  const sized = competitors.findIndex(({ sampleRows: rows }) => rows.filter((row) => row.weight !== '').length > 3);
  const { sampleRows } = competitors[sized]!;
  const rows = await menus.nth(sized).locator('[data-scrape-row]').evaluateAll((els) =>
    els.map((el) => [...el.children].map((child) => child.textContent)),
  );
  expect(rows.map(([, ...rest]) => (rest.length === 2 ? rest[0] : ''))).toEqual(
    sampleRows.map((row) => row.weight.replace(' (2 servings)', '')),
  );
  const scanTitle = await box(page.getByTestId('scan-store'));

  await expect(announcer(page)).toHaveText('Report ready', { timeout: RUN_MS });
  await expect(summary(page)).toHaveText(summaryFor('store-01'));
  await expect(page.getByText('Invented data, short menus, simple scoring')).toBeVisible();
  await expect(page.locator('[data-scrape-row]')).toHaveCount(0);
  await expect(reportTitle(page)).toHaveText(nameOf('store-01'));
  const title = await box(reportTitle(page));
  expect([title.left, title.top]).toEqual([scanTitle.left, scanTitle.top]);
  expect(await shiftTotal(page)).toBe(0);
});

test('a scan makes three announcements: the start, halfway, and the report', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  const said = await recordAnnouncements(page);
  await pickButton(page, 'store-01').click();
  await expect(announcer(page)).toHaveText('Report ready', { timeout: RUN_MS });
  expect(await said()).toEqual([`Scanning ${MENUS} menus near ${nameOf('store-01')}`, '5 of 10 menus scanned', 'Report ready']);
});

test('every view has exactly one h1, and it names the view', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  const expectTitle = async (text: string) => {
    await expect(h1(page)).toHaveCount(1);
    await expect(h1(page)).toHaveText(text);
  };
  await expectTitle(PICKER_TITLE);
  await pickButton(page, 'store-03').click();
  await expect(page.getByTestId('scrape-menu')).toHaveCount(MENUS);
  await expectTitle(nameOf('store-03'));
  await page.getByTestId('skip-to-report').click();
  await expect(page.getByTestId('paid-report-view')).toBeVisible();
  await expectTitle(nameOf('store-03'));
  await page.getByTestId('pick-another').click();
  await page.route('**/data/*.json', (route) => route.fulfill({ status: 503, body: '' }));
  await pickButton(page, 'store-05').click();
  await expect(page.getByTestId('load-error')).toBeVisible();
  await expectTitle(nameOf('store-05'));
  problems = problems.filter((text) => !text.includes('503'));
});

test('report tabs switch', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await skipTo(page, 'store-01');
  for (const { id } of DEMO_TABS) {
    await page.getByTestId(`tab-${id}`).click();
    await expect(page.getByRole('tab', { selected: true })).toHaveAttribute('data-testid', `tab-${id}`);
    await expect(page.getByRole('tabpanel').locator(TAB_MARKERS[id]).first()).toBeVisible();
  }
});

test('keyboard: arrows, Home, End move between tabs', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  for (let press = 0; press < 3; press += 1) await page.keyboard.press('Tab');
  await expect(pickButton(page, 'store-01')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(pickButton(page, 'store-01')).toBeFocused();
  await expect(reportTitle(page)).toBeFocused({ timeout: RUN_MS });

  const expectOpen = async (id: string) => {
    const tab = page.getByTestId(`tab-${id}`);
    await expect(tab).toBeFocused();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(tab).not.toHaveCSS('outline-style', 'none');
  };
  await page.keyboard.press('Tab');
  await expectOpen('summary');
  await page.keyboard.press('ArrowRight');
  await expectOpen('leaderboard');
  await page.keyboard.press('End');
  await expectOpen('improvements');
  await page.keyboard.press('Home');
  await expectOpen('summary');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel')).toBeFocused();
});

test('keyboard: focus is never lost between steps', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await pickButton(page, 'store-01').focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('skip-to-report').focus();
  await page.keyboard.press('Enter');
  await expect(reportTitle(page)).toBeFocused();
  await page.getByTestId('pick-another').focus();
  await page.keyboard.press('Enter');
  await expect(h1(page)).toBeFocused();
  await expect(h1(page)).toHaveText(PICKER_TITLE);
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0);
});

test('the report does not take focus from the page around it', async ({ page }) => {
  only('desktop');
  const frame = await openScanInHost(page);
  await pickButton(frame, 'store-01').click();
  await expect(frame.getByTestId('scrape-menu')).toHaveCount(MENUS);
  const outside = page.locator('.breadcrumb a');
  await outside.focus();
  await expect(announcer(frame)).toHaveText('Report ready', { timeout: RUN_MS });
  await expect(outside).toBeFocused();
});

test('switching dispensary mid-scrape shows only the new report', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await pickButton(page, 'store-01').click();
  await page.locator('[data-scrape-row]').first().waitFor();
  await pickButton(page, 'store-02').click();
  await expect(announcer(page)).toHaveText('Report ready', { timeout: RUN_MS });
  const expectStoreTwo = async () => {
    await expect(reportTitle(page)).toHaveText(nameOf('store-02'));
    await expect(summary(page)).toHaveText(summaryFor('store-02'));
  };
  await expectStoreTwo();
  await page.waitForTimeout(FULL_SCAN_MS);
  await expectStoreTwo();
});

test('switching while the first store still loads never shows the first store or an error', async ({ page }) => {
  only('desktop');
  const release = await holdData(page, 'store-01');
  await openDemo(page);
  await pickButton(page, 'store-01').click();
  await expect(page.getByTestId('scan-store')).toHaveText(nameOf('store-01'));
  await pickButton(page, 'store-02').click();
  await expect(page.getByTestId('scrape-menu')).toHaveCount(MENUS);
  release();
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  await expect(page.getByTestId('scan-store')).toHaveText(nameOf('store-02'));
  await page.getByTestId('skip-to-report').click();
  await expect(reportTitle(page)).toHaveText(nameOf('store-02'));
});

test('skip pressed while the data loads opens the report as soon as it arrives', async ({ page }) => {
  only('desktop');
  const release = await holdData(page, 'store-01');
  await openDemo(page);
  await pickButton(page, 'store-01').click();
  await page.getByTestId('skip-to-report').click();
  release();
  await expect(reportTitle(page)).toHaveText(nameOf('store-01'), { timeout: READY_MS });
});

test('a failed load says so, and Try again recovers', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await page.route('**/data/*.json', (route) => route.fulfill({ status: 503, body: '' }));
  await pickButton(page, 'store-03').click();
  await expect(page.getByRole('alert')).toContainText('The menus for this store did not load.');
  await expect(page.getByTestId('try-again')).toBeFocused();
  expect(problems.filter((text) => !text.includes('503'))).toEqual([]);
  problems = [];
  await page.unroute('**/data/*.json');
  await page.getByTestId('try-again').click();
  await expect(pickButton(page, 'store-03')).toBeFocused();
  await expect(announcer(page)).toHaveText('Report ready', { timeout: RUN_MS });
  await expect(reportTitle(page)).toBeFocused();
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('reduced motion skips the animation and shows the report', async ({ page }) => {
    only('desktop');
    await openDemo(page);
    await page.evaluate(() => {
      const seen = { rows: 0 };
      Object.assign(window, { seen });
      new MutationObserver(() => {
        seen.rows += document.querySelectorAll('[data-scrape-row]').length;
      }).observe(document.body, { childList: true, subtree: true });
    });
    await pickButton(page, 'store-01').click();
    await expect(reportTitle(page)).toBeVisible({ timeout: READY_MS });
    await expect(summary(page)).toHaveText(summaryFor('store-01'));
    expect(await page.evaluate(() => (window as unknown as { seen: { rows: number } }).seen.rows)).toBe(0);
  });
});

test('long names wrap at 1024 px and in the narrowest desktop frames', async ({ page }) => {
  only('laptop');
  const frame = await openScanInHost(page);
  await skipTo(frame, 'store-03');
  await frame.getByTestId('tab-leaderboard').click();
  const fits = (locator: Locator) =>
    locator.evaluate((el) => ({ width: el.clientWidth, overflow: el.scrollWidth - el.clientWidth }));
  const nameCell = frame.locator('tbody td, tbody th').filter({ hasText: nameOf('store-03') }).first();
  const cell = await fits(nameCell);
  expect(cell.width).toBeGreaterThanOrEqual(120);
  expect(cell.overflow).toBeLessThanOrEqual(1);
  expect((await fits(reportTitle(frame))).overflow).toBeLessThanOrEqual(1);
  const pageOverflow = () =>
    frame.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await pageOverflow()).toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 850, height: 768 });
  const hiddenPx = await frame.locator('table').first().evaluate(
    (table) => table.getBoundingClientRect().right - table.parentElement!.getBoundingClientRect().right,
  );
  expect(hiddenPx).toBeLessThanOrEqual(1);
  expect((await fits(nameCell)).overflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 660, height: 768 });
  const title = await reportTitle(frame).evaluate((el) => ({
    height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight),
  }));
  expect(title.height).toBeGreaterThan(title.line * 1.5);
  expect(await pageOverflow()).toBeLessThanOrEqual(0);
});

test('iframe fits the panel; the report scrolls inside it', async ({ page }) => {
  only('laptop', 'desktop');
  const frame = await openScanInHost(page);
  const panel = await page.locator('.demo-panel iframe').boundingBox();
  const expected = Math.min(0.8 * (await page.evaluate(() => window.innerHeight)), 760);
  expect(Math.abs(panel!.height - expected)).toBeLessThanOrEqual(2);

  await skipTo(frame, 'store-01');
  const scroller = frame.locator('html');
  expect(await scroller.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await scroller.evaluate(() => window.scrollTo(0, 1e6));
  await expect(frame.getByTestId('demo-methodology')).toBeInViewport();
  const top = (await box(frame.getByRole('tablist'))).top;
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThanOrEqual(4);
});

test('the first view and the scan fit from 320 to 1440 px, and skip stays in reach', async ({ page }) => {
  only('laptop');
  for (const width of [320, 360, 390, 430, 640, 768, 879, 880, 960, 1024, 1440]) {
    await page.setViewportSize({ width, height: 614 });
    await openDemo(page);
    const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect.soft(await pageWidth(), `first view at ${width}px`).toBe(width);
    await pickButton(page, 'store-03').click();
    await expect(page.getByTestId('scrape-menu')).toHaveCount(MENUS);
    expect.soft(await pageWidth(), `scan at ${width}px`).toBe(width);
    await page.locator('[data-scrape-row]', { hasText: 'no price' }).first().waitFor();
    const tallRows = await page
      .locator('[data-scrape-row]')
      .evaluateAll((rows) => rows.filter((row) => row.scrollHeight > row.clientHeight).map((row) => row.textContent));
    expect.soft(tallRows, `rows that wrap at ${width}px`).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 1e6));
    const spilled = await page.getByRole('group', { name: 'Dispensaries' }).evaluate((group) =>
      [...group.querySelectorAll('button')]
        .filter((button) => {
          const outer = button.getBoundingClientRect();
          const inner = button.firstElementChild!.getBoundingClientRect();
          return inner.top < outer.top || inner.bottom > outer.bottom || inner.left < outer.left || inner.right > outer.right;
        })
        .map((button) => button.textContent),
    );
    expect.soft(spilled, `names outside their button at ${width}px`).toEqual([]);
    const skip = page.getByTestId('skip-to-report');
    await expect.soft(skip, `skip at ${width}px`).toBeInViewport({ ratio: 1 });
    await skip.click();
    await expect(reportTitle(page)).toHaveText(nameOf('store-03'));
    expect.soft(await page.evaluate(() => window.scrollY), `report top at ${width}px`).toBe(0);
    expect.soft(await pageWidth(), `report at ${width}px`).toBe(width);
  }
});

test('at every desktop frame size, all ten menus are in view and the store name stays put', async ({ page }) => {
  only('laptop');
  test.setTimeout(60_000);
  for (const width of [560, 640, 686, 759, 760, 768, 879, 880, 942, 1038]) {
    for (const height of [480, 614, 760]) {
      for (const id of ['store-01', 'store-03']) {
        const size = `${id} at ${width}x${height}`;
        await page.setViewportSize({ width, height });
        await openDemo(page);
        await pickButton(page, id).click();
        const menus = page.getByTestId('scrape-menu');
        await expect(menus).toHaveCount(MENUS);
        expect.soft((await box(menus.last())).bottom, `last menu, ${size}`).toBeLessThanOrEqual(height);
        const scanTitle = await box(page.getByTestId('scan-store'));
        await page.getByTestId('skip-to-report').click();
        const title = await box(reportTitle(page));
        expect.soft([title.left, title.top], `store name, ${size}`).toEqual([scanTitle.left, scanTitle.top]);
      }
    }
  }
});

test('fast 4G: ready in under 1 s and at most 120 000 compressed bytes', async ({ page }) => {
  only('desktop');
  await expectFastOn4G(page, DEMO);
});
