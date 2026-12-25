import { expect, test, type Locator } from '@playwright/test';
import { CONSULTING_PAGES } from '../../src/data/consulting';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { ALL_PAGES } from './helpers/pages';
import { delayScripts, layoutShift } from './layout-shift';

const MIN_TAP_PX = 44;
const LINKEDIN = 'https://www.linkedin.com/in/chasejepson/';
const GITHUB = 'https://github.com/chase-jepson';
const RESUME = '/chase-jepson-resume.pdf';

test('header shows name, clock, nav, résumé button', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('header');
  await expect(header.getByRole('link', { name: 'Chase Jepson' })).toHaveAttribute('href', '/');
  await expect(header.locator('[data-clock]')).toHaveText(/Mexico City · \d{1,2}:\d{2} (AM|PM)/);
  await expect(header.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work/');
  await expect(header.getByRole('link', { name: 'Apps' })).toHaveAttribute('href', '/projects/');
  await expect(header.getByRole('link', { name: 'AI skills' })).toHaveAttribute('href', '/skills/');
  await expect(header.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about/');
  if (SHOW_CONSULTING) {
    await expect(header.getByRole('link', { name: 'Consulting' })).toHaveAttribute('href', '/consulting/');
  }
  await expect(header.getByRole('link', { name: 'Résumé' })).toHaveAttribute('href', RESUME);
});

test('the menu lists what I made, then who I am and how to hire me', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Primary' }).locator('a')).toHaveText([
    'Work', 'Apps', 'AI skills', 'About', ...(SHOW_CONSULTING ? ['Consulting'] : []), '', 'Résumé (opens in a new tab)',
  ]);
  await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search/');
});

test('header does not scroll sideways and every link fits the viewport', async ({ page }) => {
  await page.goto('/');
  const width = page.viewportSize()!.width;
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(width);
  const links = await page.locator('header a').all();
  expect(links).toHaveLength(SHOW_CONSULTING ? 8 : 7);
  for (const link of links) {
    const name = await link.innerText();
    const box = await link.boundingBox();
    expect(box, name).not.toBeNull();
    expect(box!.x + box!.width, name).toBeLessThanOrEqual(width);
  }
});

const HEADER_WIDTHS = [
  320, 340, 359, 360, 375, 390, 412, 430, 439, 440, 480, 549, 550, 640, 641, 767, 768, 820, 859, 860, 899, 900, 960, 1024,
  1119, 1120, 1280, 1440,
];
const PHONE_MAX_WIDTH = 640;
const NARROW_PHONE_WIDTH = 550;
const ONE_ROW_WIDTH = 860;
const ITEMS = SHOW_CONSULTING ? { ownRow: 4, menu: 7, all: 9 } : { ownRow: 3, menu: 6, all: 8 };
const rowShape = (width: number) =>
  width < NARROW_PHONE_WIDTH ? `2+3+${ITEMS.ownRow}` : width < ONE_ROW_WIDTH ? `2+${ITEMS.menu}` : `${ITEMS.all}`;
const SAME_ROW_PX = 12;
const MIN_ITEM_GAP_PX = 8;

test('the header stays tidy at every width: no overflow and no item alone on a row', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('[data-clock]')).toHaveText(/\d{1,2}:\d{2} (AM|PM)/);
  for (const width of HEADER_WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const items = await page.locator('header').locator('a, [data-clock]').evaluateAll((elements) =>
      elements.map((element) => {
        const { left, right, top, height } = element.getBoundingClientRect();
        return { isLink: element.matches('a'), left, right, height, middle: top + height / 2 };
      }),
    );
    expect(items).toHaveLength(ITEMS.all);
    const rows = items
      .toSorted((a, b) => a.middle - b.middle)
      .reduce<(typeof items)[]>((all, item) => {
        const row = all.at(-1);
        if (!row || item.middle - row[0].middle > SAME_ROW_PX) return [...all, [item]];
        return [...all.slice(0, -1), [...row, item]];
      }, []);
    const shape = rows.map((row) => row.length).join('+');
    expect.soft(shape, `items on each row at ${width}px`).toBe(rowShape(width));
    for (const row of rows) {
      const byPlace = row.toSorted((a, b) => a.left - b.left);
      byPlace.slice(1).forEach((item, i) => {
        expect.soft(item.left - byPlace[i].right, `gap at ${width}px`).toBeGreaterThanOrEqual(MIN_ITEM_GAP_PX);
      });
    }
    for (const { left, right, height, isLink } of items) {
      expect.soft(left, `left edge at ${width}px`).toBeGreaterThanOrEqual(0);
      expect.soft(right, `right edge at ${width}px`).toBeLessThanOrEqual(width);
      if (isLink && (isMobile || width <= PHONE_MAX_WIDTH)) {
        expect.soft(right - left, `tap width at ${width}px`).toBeGreaterThanOrEqual(MIN_TAP_PX);
        expect.soft(height, `tap height at ${width}px`).toBeGreaterThanOrEqual(MIN_TAP_PX);
      }
    }
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect.soft(contentWidth, `sideways scroll at ${width}px`).toBeLessThanOrEqual(width);
  }
});

test('on a phone every header, footer, and résumé link is at least 44px tall', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto('/skills/');
  const links = [
    ...(await page.locator('header a').all()),
    ...(await page.locator('footer a').all()),
  ];
  expect(links.length).toBeGreaterThanOrEqual(8);
  for (const link of links) {
    const box = (await link.boundingBox())!;
    expect(box.height, await link.innerText()).toBeGreaterThanOrEqual(MIN_TAP_PX);
  }
  const rows = page.viewportSize()!.width < NARROW_PHONE_WIDTH ? 3 : 2;
  const header = (await page.locator('header').boundingBox())!;
  expect(header.height).toBeLessThanOrEqual(rows * MIN_TAP_PX + 8);
});

test('the nav marks the current page', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Primary' });
  await page.goto('/about/');
  await expect(nav.locator('[aria-current="page"]')).toHaveText(['About']);
  for (const path of ['/projects/', '/work/use-ai/', '/work/landrace-ops/', '/work/chido-guey/', '/work/corc/']) {
    await page.goto(path);
    await expect(nav.locator('[aria-current="page"]'), path).toHaveText(['Apps']);
  }
  for (const path of ['/work/', '/work/catalog-rollout/']) {
    await page.goto(path);
    await expect(nav.locator('[aria-current="page"]'), path).toHaveText(['Work']);
  }
  await page.goto('/skills/');
  await expect(nav.locator('[aria-current="page"]')).toHaveText(['AI skills']);
  await page.goto('/');
  await expect(nav.locator('[aria-current]')).toHaveCount(0);
  await page.goto('/about/');
  const marked = nav.getByRole('link', { name: 'About' });
  const plain = nav.getByRole('link', { name: 'Work' });
  expect(await marked.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('underline');
  expect(await plain.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
});

test('the menu marks Consulting on the hub and on every service page', async ({ page }) => {
  test.skip(!SHOW_CONSULTING, 'this build has no consulting section');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  for (const path of ['/consulting/', ...CONSULTING_PAGES.map(({ slug }) => `/consulting/${slug}/`)]) {
    await page.goto(path);
    await expect(nav.locator('[aria-current="page"]'), path).toHaveText(['Consulting']);
  }
});

test('clock sits in the center of the header on wide screens', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the phone header wraps');
  await page.goto('/');
  for (const width of [1120, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const header = (await page.locator('header').boundingBox())!;
    const clock = (await page.locator('[data-clock]').boundingBox())!;
    const offset = clock.x + clock.width / 2 - (header.x + header.width / 2);
    expect(Math.abs(offset), `${width}px`).toBeLessThanOrEqual(1);
  }
});

test('screen readers hear the clock as its visible text', async ({ page }) => {
  await page.goto('/');
  const clock = page.locator('[data-clock]');
  await expect(clock).toHaveText(/\d{1,2}:\d{2} (AM|PM)/);
  await expect(clock).not.toHaveAttribute('aria-label');
  const heard = await page.locator('header').ariaSnapshot();
  expect(heard).toMatch(/Mexico City · \d{1,2}:\d{2} (AM|PM)/);
  expect(heard).not.toContain('◆');
});

test('header does not shift when the clock starts', async ({ page }) => {
  await delayScripts(page);
  await page.goto('/');
  await expect(page.locator('[data-clock]')).toHaveText(/\d{1,2}:\d{2} (AM|PM)/);
  expect(await layoutShift(page)).toBe(0);
});

const expectBothProfiles = async (place: Locator) => {
  for (const [name, url] of [['LinkedIn', LINKEDIN], ['GitHub', GITHUB]] as const) {
    const link = place.getByRole('link', { name });
    await expect(link, name).toHaveAttribute('href', url);
    await expect(link, `${name} opens a new tab`).toHaveAttribute('target', '_blank');
  }
};

for (const path of ALL_PAGES.filter((page) => page !== '/')) {
  test(`LinkedIn and GitHub are in the footer: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expectBothProfiles(page.locator('footer'));
  });
}

test('Home has LinkedIn, GitHub and the résumé button once each, and About has both profiles', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toHaveCount(0);
  for (const url of [LINKEDIN, GITHUB]) await expect(page.locator(`a[href="${url}"]`)).toHaveCount(1);
  await expect(page.locator(`a[href="${RESUME}"]`)).toHaveCount(1);
  await expectBothProfiles(page.locator('main .links'));
  await page.goto('/about/');
  await expectBothProfiles(page.locator('.contact'));
});

test('the 404 page link and the project meta links are tall enough on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto('/not-a-page/');
  const back = (await page.getByRole('link', { name: /Back to Home/ }).boundingBox())!;
  expect(back.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
  await page.goto('/work/chido-guey/');
  const boxes = await page.locator('.meta-row :is(.credit, .links) a').evaluateAll((links) =>
    links.filter((link) => link.checkVisibility()).map((link) => link.getBoundingClientRect().toJSON()),
  );
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
  boxes.slice(1).forEach((box, i) => {
    const previous = boxes[i];
    const apart = box.left >= previous.right || box.top >= previous.bottom;
    expect(apart, 'meta links do not overlap').toBe(true);
  });
});
