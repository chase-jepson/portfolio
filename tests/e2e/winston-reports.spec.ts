import { readFileSync } from 'node:fs';
import { expect, test, type Download, type FrameLocator, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { delayScripts, layoutShift } from './layout-shift';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';

const PAGE = '/work/winston-reports/';
const DEMO = '/demos/winston-reports/';
const PAGE_WIDTHS = [320, 360, 390, 430, 768, 960, 1024, 1440];
const FRAME_WIDTHS = [278, 320, 348, 600, 700, 800, 942, 1038, 1400];
const MAX_GZIP_BYTES = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
const REPORTS = ['Pricing', 'Assortment', 'Catalog audit'] as const;
type ReportName = (typeof REPORTS)[number];

type Root = Page | FrameLocator;
const isDesktop = () => test.info().project.name === 'desktop';
const isPhone = () => test.info().project.name === 'phone';
const strip = (root: Root, name: ReportName) => root.locator('.wn-strip').getByRole('button', { name });
const title = (root: Root) => root.getByRole('heading', { level: 1 });
const list = (root: Root) => root.locator('dialog.wn-list');
const panel = (root: Root) => root.locator('dialog.au-panel');

async function openDemo(page: Page, report: ReportName = 'Pricing'): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
  await pick(page, report);
  return errors;
}
async function pick(root: Root, report: ReportName) {
  if (report !== 'Pricing') await strip(root, report).click();
  await expect(strip(root, report)).toHaveAttribute('aria-pressed', 'true');
}
async function csv(download: Promise<Download>) {
  const file = await download;
  return { name: file.suggestedFilename(), lines: readFileSync(await file.path(), 'utf8').split('\n') };
}

test('from the project page: the three reports open in the frame, and the page never moves', async ({ page }) => {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -120));
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');
  await expect(frame.locator('.wn-strip')).toContainText('Invented data');
  await expect(title(frame)).toHaveText('How Quillfeather Cannabis prices against every readable menu around Port Alder');
  const before = await page.evaluate(() => window.scrollY);
  await pick(frame, 'Assortment');
  await expect(title(frame)).toHaveText('Competitive Assortment');
  await pick(frame, 'Catalog audit');
  await expect(title(frame)).toHaveText('E-Commerce Catalog Audit');
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  const bar = async (link: string) => {
    if (isPhone()) await frame.locator('.wn-bar__menu').click();
    await frame.locator('.wn-bar__links').getByRole('link', { name: link }).click();
  };
  const inside = () => frame.locator('body').evaluate(() => window.scrollY);
  const moves = async (move: () => Promise<void>, target: string) => {
    await frame.locator('body').evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await move();
    const top = () => frame.locator(target).evaluate((part) => Math.round(part.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)));
    await expect.poll(top).toBeLessThanOrEqual(1);
    await expect.poll(top).toBeGreaterThanOrEqual(-1);
    expect(await inside()).toBeGreaterThan(0);
  };
  const still = async () => expect(await page.evaluate(() => window.scrollY)).toBe(before);
  const press = (selector: string, text = '') => frame.locator(selector).filter({ hasText: text }).first().evaluate((control: HTMLElement) => control.click());
  await moves(() => press('[data-act="page"][data-value="1"]'), '#products .wn-card');
  await still();
  await strip(frame, 'Pricing').click();
  await expect(title(frame)).toContainText('How Quillfeather');
  await page.evaluate((top) => window.scrollTo(0, top), before);
  await moves(() => bar('Market'), '#market');
  await still();
  await moves(() => press('[data-act="go"]', 'See the markdowns'), '#discounts');
  await still();
  await moves(() => press('.pr-tile'), '#lines');
  await still();
});

test.describe('Competitive Pricing', () => {
  test('the two switches change the index, the rank, and the whole report', async ({ page }) => {
    const errors = await openDemo(page);
    const index = page.locator('.wn-tile b').first();
    const rank = page.locator('.pr-rank b').first();
    await expect(index).toHaveText('103.8');
    await expect(rank).toHaveText('#6');
    await page.getByRole('button', { name: 'Leave them out' }).click();
    await expect(index).toHaveText('107.0');
    await expect(page.locator('#market')).toContainText('tax-inclusive menu · left out');
    await page.getByRole('button', { name: 'Include tax-inclusive menus' }).click();
    await page.getByRole('button', { name: 'Full menu', exact: true }).click();
    await expect(index).toHaveText('97.5');
    await expect(rank).toHaveText('#3');
    await expect(page.locator('#insights h2')).toHaveText('One move, not thirty');
    await expect(page.locator('#lines')).toContainText('full menu · 69 of your 69 products (100%)');
    expect(errors).toEqual([]);
  });

  test('a category opens its widest gaps, and they lead to the product and all of its stores', async ({ page }) => {
    await openDemo(page);
    await page.locator('.pr-tile', { hasText: 'Flower' }).click();
    const drill = page.locator('.pr-drill');
    await expect(drill).toContainText('Flower runs 5.1% below the market median across 9 matched products, but on a typical item you are 0.6% above it');
    await drill.getByRole('button', { name: 'Thimbleroot Porch Light 28g' }).click();
    await expect(page.locator('.pr-found')).toContainText('1 of 40 matched products');
    await expect(page.locator('.pr-every')).toContainText('Every store listing it · $116.80 to $162');
    await expect(page.locator('.pr-listed > div')).toHaveCount(3);
  });

  test('the explorer filters, sorts, pages, and saves what it shows', async ({ page }) => {
    await openDemo(page);
    const products = page.locator('#products');
    const count = page.locator('.pr-found > span');
    await products.getByLabel('Position').selectOption('below');
    await expect(count).toHaveText('5 of 40 matched products');
    const saved = await csv(Promise.all([page.waitForEvent('download'), products.getByRole('button', { name: 'Export CSV' }).click()]).then(([file]) => file));
    expect(saved.name).toBe('winston-matched-products.csv');
    expect(saved.lines).toHaveLength(6);
    await products.getByRole('button', { name: 'Reset' }).click();
    await products.getByRole('button', { name: 'Next' }).click();
    await expect(products).toContainText('Page 2 of 3');
    await products.getByLabel('Search').fill('salve');
    await expect(count).toHaveText('1 of 40 matched products');
    await expect(products.getByLabel('Search')).toBeFocused();
    await products.getByLabel('Search').fill('nothing here');
    await expect(products).toContainText('Nothing matches those filters.');
  });

  test('the low-price shelf lists a store’s products, and hands the shared ones to the explorer', async ({ page }) => {
    await openDemo(page);
    const products = page.locator('#products');
    await products.getByRole('button', { name: 'Low-price availability' }).click();
    await products.getByRole('button', { name: 'Lantern & Loom' }).click();
    await expect(products.locator('.pr-shelf')).toContainText('Lantern & Loom · 13 products at or below $10');
    await products.getByRole('button', { name: 'Compare the 7 you both carry' }).click();
    await expect(products.getByLabel('Competitor')).toHaveValue('lantern-loom');
    await expect(products.locator('.pr-found')).toContainText('7 of 40 matched products · Lantern & Loom sells at ≤ $10');
    await products.getByRole('button', { name: 'Low-price availability' }).click();
    await products.getByRole('button', { name: '$5', exact: true }).click();
    await expect(products).toContainText('At or below $5');
  });

  test('the store with no menu hides and shows, and a column sorts both ways', async ({ page }) => {
    await openDemo(page);
    const field = page.locator('[data-part="field"]');
    await expect(field.locator('.wn-row')).toHaveCount(9);
    await field.getByRole('button', { name: 'Show 1 store with no menu' }).click();
    await expect(field.locator('.wn-row')).toHaveCount(10);
    const sort = field.getByRole('columnheader', { name: 'Price index' });
    await sort.getByRole('button').click();
    await expect(sort).toHaveAttribute('aria-sort', 'ascending');
    await expect(field.locator('.wn-row').nth(1)).toContainText('Ninepin Greens');
    await sort.getByRole('button').click();
    await expect(field.locator('.wn-row').nth(1)).toContainText('Inkwell & Thistle');
  });
});

test.describe('Competitive Assortment', () => {
  test('the zero: its price range, and the list behind the typical count', async ({ page }) => {
    const errors = await openDemo(page, 'Assortment');
    const ranges = page.locator('#price-ranges');
    await ranges.getByLabel('Category', { exact: true }).selectOption('Vapes');
    await ranges.getByLabel('Package size').selectOption('0.5g');
    const row = ranges.locator('.wn-row', { hasText: '$20 to under $30' });
    const counts = row.locator('.wn-count');
    await expect(counts.first()).toHaveText('0');
    await expect(counts.first()).toBeDisabled();
    await expect(row).toContainText('2.5 fewer items');
    await counts.nth(1).click();
    await expect(list(page).getByRole('heading')).toHaveText('Vapes · All subcategories · 0.5g · All pack counts · $20 to under $30');
    await expect(list(page)).toContainText('13 product listings · 6 stores');
    await list(page).getByLabel('Store').selectOption('lantern-loom');
    await expect(list(page).locator('.wn-row:not(.wn-row--head)')).toHaveCount(3);
    await list(page).getByLabel('Search these products').fill('mint');
    await expect(list(page).locator('.wn-row:not(.wn-row--head)')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(list(page)).toBeHidden();
    await expect(counts.nth(1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('a category opens its types, and unknown items hold a comparison back', async ({ page }) => {
    await openDemo(page, 'Assortment');
    const section = page.locator('#categories');
    await section.getByRole('button', { name: 'Edibles', exact: true }).click();
    await expect(section).toContainText('3 of your items unclassified');
    await expect(section).toContainText('Not benchmarked');
    await section.getByText('See 3 menus left out of this subcategory benchmark').click();
    await expect(section.locator('.wn-support li')).toHaveCount(3);
    await section.getByRole('button', { name: 'Reset filters' }).click();
    await expect(section).toContainText('Your menu, by category');
  });

  test('a brand is typed or picked, by mouse or keyboard, and lists its products', async ({ page }) => {
    await openDemo(page, 'Assortment');
    const section = page.locator('#popularity');
    const box = section.getByRole('combobox', { name: 'Brand' });
    await box.fill('pepper');
    await expect(section.getByRole('option')).toHaveText(['Pepperwheel']);
    await box.press('ArrowDown');
    await expect(section.getByRole('option')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(section).toContainText('7 products · Pepperwheel');
    await section.getByRole('button', { name: 'Show every brand, not only Pepperwheel' }).click();
    await expect(section).toContainText('Showing 1–15 of 95');
    await section.getByRole('button', { name: 'Brands' }).click();
    await section.getByRole('button', { name: 'Show the brand list' }).click();
    await expect(section.getByRole('option')).toHaveCount(11);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    await expect(section.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(section.getByRole('option').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(section.getByRole('listbox')).toBeHidden();
    await section.getByRole('button', { name: 'Show the brand list' }).click();
    await expect(section.getByRole('listbox')).toBeVisible();
    await section.getByRole('button', { name: 'Reset filters' }).focus();
    await expect(section.getByRole('listbox')).toBeHidden();
  });

  test('the dots answer to the mouse and the keyboard, and the table saves', async ({ page }) => {
    await openDemo(page, 'Assortment');
    const dot = page.locator('.wn-scatter').getByRole('button', { name: /^Saltbrick Supply/ });
    await dot.focus();
    await expect(page.locator('.wn-tip')).toContainText('Depth rank #2 of 7');
    await page.keyboard.press('Enter');
    await expect(list(page)).toContainText('48 product listings · 1 store');
    await list(page).getByRole('button', { name: 'Close the product list' }).click();
    const none = page.locator('.wn-map').getByRole('button', { name: /^Fogbell/ });
    await none.click();
    await expect(list(page)).toBeHidden();
    await expect(page.locator('.wn-tip')).toContainText('Menu not readable');
    const saved = await csv(Promise.all([page.waitForEvent('download'), page.locator('#market').getByRole('button', { name: 'Export CSV' }).click()]).then(([file]) => file));
    expect(saved.lines).toHaveLength(10);
  });
});

test.describe('E-Commerce Catalog Audit', () => {
  test('a count opens its list, a product opens inside it, and both lead back to the count', async ({ page }) => {
    const errors = await openDemo(page, 'Catalog audit');
    const count = page.getByRole('button', { name: 'Concentrates, Listings: 7' });
    await count.click();
    await expect(panel(page).getByRole('heading', { level: 2 })).toHaveText('Concentrates · All listings');
    await panel(page).getByRole('button', { name: 'House Badder' }).click();
    await expect(panel(page)).toContainText('Quillfeather · Quillfeather Cannabis');
    await expect(panel(page)).toContainText('The captured description field was empty.');
    await panel(page).getByRole('button', { name: '← Back to listings' }).click();
    await expect(panel(page)).toContainText('7 matching listings');
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(count).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('a field that is empty and a field that nobody read look different', async ({ page }) => {
    await openDemo(page, 'Catalog audit');
    const products = page.locator('#products');
    await products.getByLabel('Show').selectOption('all');
    await products.getByLabel('Search').fill('root cellar');
    await products.getByRole('button', { name: 'Details for Root Cellar Cola' }).click();
    await expect(panel(page)).toContainText('Not fully assessed');
    await expect(panel(page)).toContainText('This does not establish whether the live listing has a description.');
    await panel(page).getByRole('button', { name: 'Close details' }).click();
    await products.getByLabel('Search').fill('winter hand');
    await products.getByRole('button', { name: 'Details for Winter Hand Salve' }).click();
    await expect(panel(page)).toContainText('Empty source field');
    await expect(panel(page).locator('.au-photos svg')).toHaveCount(2);
  });

  test('tabs, filters, pages, and the store picker', async ({ page }) => {
    await openDemo(page, 'Catalog audit');
    const products = page.locator('#products');
    const count = products.locator('.au-result b');
    for (const [tab, found] of [['Product details', '1 listing'], ['Attributes', '27 listings'], ['Descriptions', '13 listings'], ['Images', '8 listings'], ['All findings', '34 listings']] as const) {
      await products.getByRole('button', { name: tab, exact: true }).click();
      await expect(count, tab).toHaveText(found);
    }
    await products.getByRole('button', { name: 'Next' }).click();
    await expect(products).toContainText('26–34 of 34 · Page 2 of 2');
    await products.getByLabel('Finding').selectOption('missing-brand');
    await expect(products).toContainText('No matching listings');
    await page.getByLabel('Store', { exact: true }).selectOption('quillfeather');
    await expect(count).toHaveText('34 listings');
    await expect(page.locator('#overview .wn-eyebrow').first()).toHaveText('Snapshot · Quillfeather Cannabis');
    const saved = await csv(Promise.all([page.waitForEvent('download'), products.getByRole('button', { name: 'Export this view' }).click()]).then(([file]) => file));
    expect(saved.lines).toHaveLength(35);
    await expect(page.locator('.wn-toast')).toHaveText('Exported 34 store listings.');
  });
});

test('every report folds its method open, and none says how the live report scores a store', async ({ page }) => {
  for (const report of REPORTS) {
    await openDemo(page, report);
    const folds = page.locator('#method details');
    for (const fold of await folds.all()) await fold.locator('summary').click();
    expect(await folds.evaluateAll((all) => all.every((fold) => (fold as HTMLDetailsElement).open)), report).toBe(true);
    const text = (await page.locator('[data-report]').innerText()).replace(/\$[\d.,]+/g, '$');
    expect(text).toContain('Winston by Treez');
    if (isPrivateDataMissing) continue;
    expect(brokenRules(text, privateRules('winston-reports')), report).toEqual([]);
    expect(brokenRules(text, privateRules('winston-reports-method')), report).toEqual([]);
  }
});

test('all text passes AA contrast in every report', async ({ page }) => {
  for (const report of REPORTS) {
    await openDemo(page, report);
    const pale = await page.evaluate(() => {
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgba = (color: string) => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        return [...canvas.getImageData(0, 0, 1, 1).data];
      };
      const light = (color: string) => {
        const [r, g, b] = rgba(color).map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const found: string[] = [];
      for (const element of document.querySelectorAll<HTMLElement>('#demo *')) {
        const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join('').trim();
        if (!own || !element.checkVisibility() || element.closest('svg, :disabled, option')) continue;
        let behind: Element | null = element;
        while (behind && rgba(getComputedStyle(behind).backgroundColor)[3]! < 230) behind = behind.parentElement;
        const [a, b] = [light(getComputedStyle(element).color), light(behind ? getComputedStyle(behind).backgroundColor : '#fff')];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5) found.push(`${ratio.toFixed(2)} ${element.className} "${own.slice(0, 40)}"`);
      }
      return [...new Set(found)];
    });
    expect(pale, report).toEqual([]);
  }
});

test('reduced motion: nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page, 'Assortment');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  await page.locator('.wn-map .wn-dot').first().focus();
  await expect(page.locator('.wn-tip')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('a link in the bar brings its section into view, under the bar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page, 'Assortment');
  if (isPhone()) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('.wn-bar').getByRole('link', { name: 'Popularity' }).click();
  const [bar, heading] = [await page.locator('.wn-bar__in').boundingBox(), await page.locator('#popularity h2').boundingBox()];
  expect(heading!.y).toBeGreaterThan(bar!.y + bar!.height);
  expect(heading!.y).toBeLessThan(page.viewportSize()!.height / 2);
  if (isPhone()) await expect(page.locator('.wn-bar__links')).toBeHidden();
});

test('no sideways scroll on the page, at any width', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  for (const width of PAGE_WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);
  }
});

test('inside the demo, at every frame width: only a table scrolls sideways, and the strip fits', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own sizes');
  for (const report of REPORTS) {
    await page.setViewportSize({ width: 1000, height: 700 });
    await openDemo(page, report);
    for (const width of FRAME_WIDTHS) {
      await page.setViewportSize({ width, height: 700 });
      const wide = await page.evaluate(() => {
        const edge = document.documentElement.clientWidth;
        const boxes = [document.documentElement, ...document.querySelectorAll('.wn-card, .wn-strip, .wn-strip *, .wn-bar__in, h1, h2')];
        const over = boxes.filter((box) => box.scrollWidth > box.clientWidth + 1 && box.clientWidth > 0 && getComputedStyle(box).display !== 'inline');
        const out = [...document.querySelectorAll('.wn-strip *, .wn-card')].filter((box) => box.getBoundingClientRect().right > edge + 1);
        return [...over, ...out].map((box) => `${box.tagName}.${box.className}`);
      });
      expect(wide, `${report} at ${width}px`).toEqual([]);
    }
  }
});

test('phone: fingers get 44 px, and text boxes 16 px, in every report', async ({ page }) => {
  test.skip(!isPhone(), 'phone sizes');
  await page.setViewportSize({ width: 348, height: 675 });
  const tooSmall = () =>
    page.locator('button:visible, summary:visible, select:visible, input:visible, a[data-act]:visible, .wn-bar__links a:visible').evaluateAll((controls) =>
      controls.flatMap((control) => {
        const edge = getComputedStyle(control, '::before');
        const box = (control.closest('.wn-field, .au-panel__search') ?? control).getBoundingClientRect();
        const isEdged = edge.content !== 'none' && edge.position === 'absolute';
        const [width, height] = [Math.max(box.width, isEdged ? parseFloat(edge.width) : 0), Math.max(box.height, isEdged ? parseFloat(edge.height) : 0)];
        const isSmallType = control.matches('select, input') && parseFloat(getComputedStyle(control).fontSize) < 16;
        return width < 43.5 || height < 43.5 || isSmallType ? [`${control.className} "${control.textContent?.trim().slice(0, 30)}" ${Math.round(width)} by ${Math.round(height)}`] : [];
      }));
  await openDemo(page);
  expect(await tooSmall(), 'pricing').toEqual([]);
  await page.locator('.pr-tile').first().tap();
  await page.locator('.pr-table--products .wn-row--go').first().tap();
  expect(await tooSmall(), 'pricing, opened').toEqual([]);
  await page.getByRole('button', { name: 'Low-price availability' }).tap();
  expect(await tooSmall(), 'the low-price shelf').toEqual([]);
  await strip(page, 'Assortment').tap();
  await expect(title(page)).toHaveText('Competitive Assortment');
  expect(await tooSmall(), 'assortment').toEqual([]);
  await page.getByRole('button', { name: 'Menu', exact: true }).tap();
  expect(await tooSmall(), 'the menu').toEqual([]);
  await page.locator('.wn-bar').getByRole('link', { name: 'Method' }).tap();
  await page.locator('.wn-best button').last().tap();
  expect(await tooSmall(), 'a list').toEqual([]);
  await list(page).getByRole('button', { name: 'Close the product list' }).tap();
  await strip(page, 'Catalog audit').tap();
  await expect(title(page)).toHaveText('E-Commerce Catalog Audit');
  expect(await tooSmall(), 'the audit').toEqual([]);
  await page.locator('.au-card').first().tap();
  expect(await tooSmall(), 'a list of the audit').toEqual([]);
  await panel(page).locator('.au-list button').first().tap();
  expect(await tooSmall(), 'a product of the audit').toEqual([]);
});

test('loading never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
});

test('the report uses its own typeface', async ({ page }) => {
  await openDemo(page);
  expect(await page.evaluate(() => document.fonts.check('700 16px "Hanken Grotesk"') && [...document.fonts].some((font) => font.family.includes('Hanken Grotesk') && font.status === 'loaded'))).toBe(true);
});

test('the first load is small, and ready in under a second on fast 4G', async ({ page }) => {
  test.skip(!isDesktop(), 'weight does not depend on width');
  const { gzipBytes, files } = await demoWeight('dist', 'demos/winston-reports/index.html');
  expect(gzipBytes, files.join('\n')).toBeLessThanOrEqual(MAX_GZIP_BYTES);

  await page.addInitScript(() => {
    new MutationObserver((changes) => {
      const isReady = changes.some(({ target }) => (target as HTMLElement).dataset.ready === 'true');
      if (isReady) Object.assign(window, { __readyAt: performance.now() });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  const times: number[] = [];
  for (let run = 0; run < 3; run += 1) {
    await page.goto('about:blank');
    await page.goto(DEMO, { waitUntil: 'commit' });
    const readyAt = () => page.evaluate(() => (window as unknown as { __readyAt?: number }).__readyAt ?? 0);
    await expect.poll(readyAt).toBeGreaterThan(0);
    times.push(Math.round(await readyAt()));
  }
  expect(times.toSorted((a, b) => a - b)[1], `ready after ${times.join(', ')} ms`).toBeLessThan(READY_MAX_MS);
});

test('without JavaScript the pricing report still shows, with a line on what is missing', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.no-script')).toContainText('need JavaScript');
  await expect(page.locator('.wn-tile b').first()).toHaveText('103.8');
  await context.close();
});

test('the keyboard keeps its place when its control goes away', async ({ page }) => {
  await openDemo(page);
  const products = page.locator('#products');
  await products.getByRole('button', { name: 'Next' }).press('Enter');
  await products.getByRole('button', { name: 'Next' }).press('Enter');
  await expect(products).toContainText('Page 3 of 3');
  await expect(products.getByRole('button', { name: 'Prev' })).toBeFocused();
  await page.getByRole('link', { name: 'see full menu' }).press('Enter');
  await expect(page.locator('#snapshot')).toBeFocused();
});

test('the message about an export shows inside the open list, and an empty list has nothing to export', async ({ page }) => {
  await openDemo(page, 'Catalog audit');
  await page.locator('#overview [data-act="list"]').first().click();
  const search = panel(page).getByLabel('Search these listings');
  await search.fill('gummies');
  const count = Number.parseInt(await panel(page).locator('.au-panel__count').innerText(), 10);
  await search.fill('zzz');
  await expect(panel(page).getByRole('button', { name: 'Export this list' })).toBeDisabled();
  await search.fill('house');
  const shown = Number.parseInt(await panel(page).locator('.au-panel__count').innerText(), 10);
  expect(shown).toBeGreaterThan(count);
  const saved = await csv(Promise.all([page.waitForEvent('download'), panel(page).getByRole('button', { name: 'Export this list' }).click()]).then(([file]) => file));
  expect(saved.lines).toHaveLength(shown + 1);
  await expect(panel(page).locator('.wn-toast')).toHaveText(new RegExp(`^Exported ${shown} `));
});

test('a report that does not load says so, and loads on a later press', async ({ page, context }) => {
  await openDemo(page);
  await context.setOffline(true);
  await strip(page, 'Assortment').click();
  await expect(page.locator('[data-problem]')).toContainText('did not load');
  await context.setOffline(false);
  await strip(page, 'Catalog audit').click();
  await expect(title(page)).toHaveText('E-Commerce Catalog Audit');
  await expect(page.locator('[data-problem]')).toBeEmpty();
});
