import { expect, test, type Page } from '@playwright/test';
import { courses } from '../../src/demos/landrace/academy/content';
import { BAR_PX, HOST, PICKER_TITLE, box, h1, hostFrame, only, openHost, waitReady, type Scope } from './landrace-tools';

const ACADEMY = '/demos/landrace/academy/';
const SCAN = '/demos/landrace/';
const PHONE_SCAN = '/demos/landrace/phone/';
const ACADEMY_TITLE = 'Three courses, one open lesson in each.';
const [ANALYTICS] = courses;

const bar = (scope: Scope) => scope.getByRole('navigation', { name: 'Landrace Ops demo' });
const academyLink = (scope: Scope) => bar(scope).getByRole('link', { name: 'Operations Academy' });
const scanLink = (scope: Scope) => bar(scope).getByRole('link', { name: 'Market Scan' });
const historyLength = (page: Page) => page.evaluate(() => history.length);

async function open(page: Page, path: string, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await waitReady(page);
}

test('every page has the bar, marks the open part, and links to the right version of the other one', async ({ page }) => {
  only('laptop');
  const cases = [
    { path: ACADEMY, sizes: [[1038, 760], [942, 614], [686, 760], [558, 480]], scan: SCAN },
    { path: ACADEMY, sizes: [[430, 675], [348, 675], [278, 480]], scan: PHONE_SCAN },
    { path: SCAN, sizes: [[1038, 760], [942, 614], [686, 760], [558, 480], [320, 480]], scan: SCAN },
    { path: PHONE_SCAN, sizes: [[597, 675], [348, 675], [278, 480]], scan: PHONE_SCAN },
  ] as const;
  for (const { path, sizes, scan } of cases) {
    for (const [width, height] of sizes) {
      const label = `${path} at ${width}x${height}`;
      await open(page, path, width, height);
      await expect(bar(page).getByRole('link'), label).toHaveCount(2);
      await expect(academyLink(page), label).toHaveAttribute('href', ACADEMY);
      await expect(scanLink(page), label).toHaveAttribute('href', scan);
      const [open_, other] = path === ACADEMY ? [academyLink(page), scanLink(page)] : [scanLink(page), academyLink(page)];
      await expect(open_, label).toHaveAttribute('aria-current', 'page');
      await expect(other, label).not.toHaveAttribute('aria-current');
      for (const link of [open_, other]) {
        const { top, height: tall, width: wide } = await box(link);
        expect.soft([top, tall], label).toEqual([0, BAR_PX]);
        expect.soft(wide, label).toBeGreaterThanOrEqual(BAR_PX);
      }
    }
  }
});

test('the links work both ways and replace the page in the history', async ({ page }) => {
  only('laptop');
  for (const [width, height, scan] of [[1038, 760, SCAN], [348, 675, PHONE_SCAN]] as const) {
    await page.goto('about:blank');
    await open(page, ACADEMY, width, height);
    const before = await historyLength(page);
    await scanLink(page).click();
    await page.waitForURL(`**${scan}`);
    await expect(h1(page)).toHaveText(PICKER_TITLE);
    await academyLink(page).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(`**${ACADEMY}`);
    await expect(h1(page)).toHaveText(ACADEMY_TITLE);
    expect(await historyLength(page)).toBe(before);
  }
});

test('the links are plain links without JavaScript', async ({ browser, baseURL }) => {
  only('laptop');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(ACADEMY);
  await scanLink(page).click();
  await page.waitForURL(`**${SCAN}`);
  await academyLink(page).click();
  await page.waitForURL(`**${ACADEMY}`);
  await context.close();
});

test('a click with a modifier key opens a new tab, as with any link', async ({ page, context }) => {
  only('laptop');
  await open(page, ACADEMY, 1038, 760);
  for (const [link, path] of [[scanLink(page), SCAN], [academyLink(page), ACADEMY]] as const) {
    const [tab] = await Promise.all([context.waitForEvent('page'), link.click({ modifiers: ['ControlOrMeta'] })]);
    expect(new URL(tab.url()).pathname).toBe(path);
    await tab.close();
  }
  expect(new URL(page.url()).pathname).toBe(ACADEMY);
});

test('the link of the open academy leads home, and typed answers stay', async ({ page }) => {
  only('laptop');
  await open(page, ACADEMY, 1038, 760);
  const openWorkbook = async () => {
    await page.getByRole('button', { name: ANALYTICS!.title, exact: true }).click();
    await page.getByRole('button', { name: 'Start lesson' }).click();
    await page.getByRole('button', { name: 'Workbook', exact: true }).click();
  };
  await openWorkbook();
  await page.getByRole('textbox').fill('Dana checks on Monday');
  await academyLink(page).click();
  await expect(h1(page)).toHaveText(ACADEMY_TITLE);
  await expect(h1(page)).toBeFocused();
  await openWorkbook();
  await expect(page.getByRole('textbox')).toHaveValue('Dana checks on Monday');
});

test('a scan keeps the bar in view, and only the shortest frames open it right below the bar', async ({ page }) => {
  only('laptop');
  for (const [path, width, height, top] of [
    [SCAN, 1038, 760, 0], [SCAN, 942, 614, 0], [SCAN, 1038, 480, -BAR_PX], [SCAN, 686, 480, -BAR_PX],
    [PHONE_SCAN, 348, 600, 0], [PHONE_SCAN, 278, 480, -BAR_PX],
  ] as const) {
    const label = `${path} at ${width}x${height}`;
    await open(page, path, width, height);
    const barTop = async () => (await box(bar(page))).top;
    expect(await barTop(), `picker, ${label}`).toBe(0);
    await page.getByTestId('pick-store-01').click();
    await expect.poll(barTop, `scan, ${label}`).toBe(top);
    if (path === SCAN) await page.getByTestId('skip-to-report').click();
    await expect(page.getByTestId(path === SCAN ? 'paid-report-view' : 'card-position'), label).toBeVisible();
    expect(await barTop(), `report, ${label}`).toBe(top);
    await page.getByTestId(path === SCAN ? 'pick-another' : 'change-store').click();
    await expect.poll(barTop, `stores again, ${label}`).toBe(0);
  }
});

test('on the project page the frame opens the academy, and one press on Back still leaves the page', async ({ page }) => {
  only('phone', 'laptop', 'desktop');
  await page.goto('/');
  await page.goto(HOST);
  const frame = await openHost(page);
  await expect(page.locator('.demo-panel iframe')).toHaveCount(1);
  await expect(h1(frame)).toHaveText(ACADEMY_TITLE);
  const before = await historyLength(page);
  await scanLink(frame).click();
  await expect(h1(frame)).toHaveText(PICKER_TITLE);
  const isPhone = test.info().project.name === 'phone';
  expect(await hostFrame(page).locator('body').evaluate(() => location.pathname)).toBe(isPhone ? PHONE_SCAN : SCAN);
  await academyLink(frame).click();
  await expect(h1(frame)).toHaveText(ACADEMY_TITLE);
  await frame.getByRole('button', { name: ANALYTICS!.title, exact: true }).click();
  await expect(h1(frame)).toHaveText(ANALYTICS!.title);
  expect(await historyLength(page)).toBe(before);
  await page.goBack();
  expect(new URL(page.url()).pathname).toBe('/');
});
