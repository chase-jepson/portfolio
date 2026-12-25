import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type FrameLocator, type Locator, type Page, type Response } from '@playwright/test';
import { AFTER_DOUBLE_PRESS_MS, DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/work/bulk-price-update/';
const DEMO = '/demos/bulk-price-update/';
const WIDTHS = [320, 360, 390, 430, 640, 641, 768, 900, 960, 1024, 1200, 1440];
const MAX_GZIP_BYTES = 90 * 1024;
const LATER_MAX_GZIP_BYTES = 110 * 1024;
const READY_MAX_MS = 1000;
const RELEASED_SCRIPT = /\/BulkPriceUpdate\.\S+\.js\b/;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
const MIN_TAP = 44;

type Root = Page | FrameLocator;
const isDesktop = () => test.info().project.name === 'desktop';
const isPhone = () => test.info().project.name === 'phone';
const next = (root: Root) => root.locator('.o-next');
const guide = (root: Root) => root.locator('.o-guide p');
const windowOf = (root: Root) => root.locator('dialog[open]');
const button = (root: Root | Locator, name: string | RegExp) => root.getByRole('button', { name, exact: typeof name === 'string' });

async function follow(root: Root, label: string) {
  await expect(next(root)).toHaveText(label);
  await next(root).click();
}

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  return errors;
}

const openVersion = async (page: Page, name: RegExp) => {
  const errors = await open(page);
  await button(page, name).click();
  return errors;
};

async function toFailingRows(root: Root) {
  await follow(root, 'Use the sample file');
  await follow(root, 'Validate the file');
  await expect(root.getByText('7 of 40 rows need attention')).toBeVisible();
}

async function toImported(root: Root) {
  await toFailingRows(root);
  await follow(root, 'Open the spreadsheet');
  await button(windowOf(root), 'Fix them for me').click();
  await button(windowOf(root), 'Save and upload').click();
  await follow(root, 'Import them');
  await button(windowOf(root), 'Import').click();
  await expect(root.getByText('Completed with Errors')).toBeVisible();
}

async function toUndoReview(root: Root) {
  await toImported(root);
  await follow(root, 'Open Price Changes');
  await follow(root, 'Skip to the next day');
  await follow(root, 'Undo the import');
  await expect(button(root, 'Will Revert (22)')).toBeVisible();
}

const openAt = (to: (root: Root) => Promise<void>) => async (page: Page) => {
  const errors = await openVersion(page, /Released/);
  await to(page);
  return errors;
};
const openFailingRows = openAt(toFailingRows);
const openImported = openAt(toImported);
const openUndoReview = openAt(toUndoReview);

const lowestNameContrast = (sheet: Locator) =>
  sheet.locator('.o-name span').evaluateAll((names) => {
    const rgba = (color: string) => color.match(/[\d.]+/g)!.map(Number);
    const backgroundOf = (element: Element) => {
      for (let at: Element | null = element; at; at = at.parentElement) {
        const color = rgba(getComputedStyle(at).backgroundColor);
        if (color[3] !== 0) return color;
      }
      return [255, 255, 255];
    };
    const luminance = (color: number[]) => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const share = value / 255;
        return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    return Math.min(
      ...names.map((name) => {
        const [light, dark] = [luminance(rgba(getComputedStyle(name).color)), luminance(backgroundOf(name))].sort((a, b) => b - a);
        return (light! + 0.05) / (dark! + 0.05);
      }),
    );
  });

test('the whole story, inside the project page, with one button', async ({ page }) => {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('astro-island[ssr]')).toHaveCount(0);

  await follow(frame, 'Do it for me');
  await expect(frame.locator('.p-cell-price').first()).toHaveText('$20.00');
  await expect(frame.locator('.p-cell-price').nth(1)).toBeInViewport({ ratio: 1 });
  await expect(frame.locator('.p-table--products tbody input:checked')).toHaveCount(2);
  const all = frame.getByLabel('Select all on this page');
  expect(await all.evaluate((box) => (box as HTMLInputElement).indeterminate), 'the prototype shows no dash').toBe(false);
  await expect(all).not.toBeChecked();
  await expect(frame.locator('.o-parts .is-in')).toHaveCount(0);

  await follow(frame, 'See my second idea');
  await expect(frame.locator('.o-parts .is-in')).toHaveCount(2);
  await follow(frame, 'Use the sample file');
  await follow(frame, 'Open History');
  await expect(frame.locator('.p-table--logs tbody tr').first()).toContainText('Failed');
  await expect(frame.getByText('defaultPrices/base must')).toBeVisible();

  await follow(frame, 'See what was released');
  await expect(frame.locator('.o-parts .is-in')).toHaveCount(4);
  await follow(frame, 'Use the sample file');
  await follow(frame, 'Validate the file');
  await expect(frame.getByText('7 of 40 rows need attention')).toBeInViewport({ ratio: 1 });
  await expect(guide(frame)).toContainText('Four mistakes flag 7 rows.');

  await follow(frame, 'Open the spreadsheet');
  await button(windowOf(frame), 'Fix them for me').click();
  await button(windowOf(frame), 'Save and upload').click();
  await expect(button(frame, 'Import 39 Rows')).toBeVisible();
  await follow(frame, 'Import them');
  await expect(windowOf(frame)).toContainText('Import 39 price update rows?');
  await button(windowOf(frame), 'Import').click();
  await expect(frame.getByText(/^Processing · \d+ of 39 rows$/)).toBeVisible();
  await expect(guide(frame)).toHaveText('37 rows worked. One failed, and one worked only in part. What changed?');

  await follow(frame, 'Open Price Changes');
  await expect(frame.getByText('25 price changes', { exact: true })).toBeInViewport({ ratio: 1 });
  await follow(frame, 'Skip to the next day');
  await follow(frame, 'Undo the import');
  for (const name of ['Will Revert (22)', 'Changed Since Import (2)', 'Tier unavailable (1)']) await expect(button(frame, name)).toBeVisible();
  await expect(guide(frame)).toContainText('The team designed this page.');
  await follow(frame, 'Undo it');
  await expect(windowOf(frame)).toContainText('22 price changes will be reverted. 3 prices are left as they are.');
  await button(windowOf(frame), 'Undo Import').click();
  await expect(frame.getByText('Reverted 22 price changes. Skipped 2 that changed after the import. Skipped 1 whose price tier is deleted or inactive.')).toBeVisible();
  await expect(frame.locator('.k-alert--yellow'), 'the note is about prices that went back').toHaveCount(0);
  await follow(frame, 'Open Price Changes');
  await expect(frame.getByText('Left alone').first()).toBeVisible();
  await follow(frame, 'Start over');
  await expect(next(frame)).toHaveText('Do it for me');
});

test('by hand: the four mistakes, one cell at a time', async ({ page }) => {
  const errors = await openFailingRows(page);
  await button(page, 'Upload Corrected File').click();
  const sheet = windowOf(page);
  await expect(sheet).toContainText('Four mistakes to fix');
  expect(await lowestNameContrast(sheet), 'the product names, flagged ones too').toBeGreaterThanOrEqual(4.5);
  await sheet.getByLabel('Row 7, Price Tier Name').fill('Top Shelf Flower');
  await expect(sheet).toContainText('Three mistakes to fix');
  await sheet.getByLabel('Row 8, Base Price').fill('24');
  await button(sheet, 'Delete row 21').click();
  await expect(sheet).toContainText('One mistake to fix');

  await button(sheet, 'Save and upload').click();
  await expect(page.getByText('1 of 39 rows need attention')).toBeVisible();
  await follow(page, 'Open the spreadsheet');
  await windowOf(page).getByLabel('Row 17, Weir Street - Price').fill('36.55');
  await expect(windowOf(page)).toContainText('Every row is fine now.');
  await button(windowOf(page), 'Save and upload').click();
  await expect(page.getByText('Ready to import')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the undo review puts each price in its group, and shows the price it goes back to', async ({ page }) => {
  const errors = await openUndoReview(page);
  const rows = page.locator('.r-undo .k-table tbody tr');
  const lemon = rows.filter({ hasText: 'Lemon Static - 7 g' });
  await expect(lemon.locator('td[data-label="After undo"]'), 'the price before the import, not the imported $58.00').toHaveText('$55.00');
  await button(page, 'Changed Since Import (2)').click();
  await expect(rows.locator('td[data-label="SKU"]')).toHaveText(['Lemon Static - 3.5 g', 'Copper Kettle Live Resin - 1 g']);
  await button(page, 'Tier unavailable (1)').click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Velvet Porch');
  expect(errors).toEqual([]);
});

test('in the frame on a 320 phone, the strip drops its four marks, and the undo review shows a tab count and the first price', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own size');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(PAGE);
  await page.locator('.demo-panel iframe:visible').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(next(frame)).toHaveText('Do it for me');
  await expect(frame.locator('astro-island[ssr]')).toHaveCount(0);
  expect(await frame.locator('html').evaluate((html) => [html.clientWidth, html.clientHeight]), 'the frame').toEqual([278, 480]);
  const pageY = await page.evaluate(() => window.scrollY);
  await button(frame, /Released/).click();
  await toUndoReview(frame);
  expect(await page.evaluate(() => window.scrollY), 'only the product box scrolls, never the project page').toBe(pageY);

  await expect(frame.locator('.o-parts')).toBeHidden();
  await expect(guide(frame)).toContainText('The team designed this page.');
  await expect(button(frame, 'Will Revert (22)')).toBeInViewport({ ratio: 1 });
  const row = frame.locator('.r-undo .k-table tbody tr').first();
  await expect(row.locator('td[data-label="SKU"]')).toHaveText('Lemon Static - 7 g');
  await expect(row.locator('td.is-title'), 'the first card’s name').toBeInViewport({ ratio: 1 });
  const [tabs, card] = [(await frame.locator('.r-groups').boundingBox())!, (await row.boundingBox())!];
  expect(card.y, 'the pinned tabs don’t cover the card').toBeGreaterThanOrEqual(tabs.y + tabs.height);

  await page.setViewportSize({ width: 320, height: 800 });
  await expect(frame.locator('.o-parts')).toBeVisible();
});

test('a visitor can download the prices, change one, and bring the file back', async ({ page }) => {
  const errors = await openVersion(page, /Released/);
  await button(page, /^Generate Pricing Export/).click();
  await expect(windowOf(page)).toContainText('Active (38 rows)');
  await button(windowOf(page), 'Generate Export').click();
  await expect(windowOf(page)).toContainText('Generating Export...');
  await page.keyboard.press('Escape');
  await expect(windowOf(page)).toContainText('Export Ready!');
  const download = page.waitForEvent('download');
  await button(windowOf(page), 'Download').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('wickerby_pricing_active_20270114174210.csv');
  const text = readFileSync(await file.path(), 'utf8');
  expect(text.split('\n')).toHaveLength(40);

  await button(page, /^Choose CSV File to Import/).click();
  const mine = { name: 'mine.csv', mimeType: 'text/csv', buffer: Buffer.from(text.replace(',45.00,', ',44.00,')) };
  await page.getByLabel('A file of your own').setInputFiles(mine);
  await follow(page, 'Validate the file');
  await follow(page, 'Import them');
  await button(windowOf(page), 'Import').click();
  await expect(page.locator('.r-head .k-pill')).toHaveText('Completed');
  await follow(page, 'Open Price Changes');
  await expect(page.getByText('1 price changes', { exact: true })).toBeVisible();
  await expect(page.locator('.k-table tbody tr')).toContainText('$45.00');
  await expect(page.locator('.k-table tbody tr')).toContainText('$44.00');
  expect(errors).toEqual([]);
});

test('on a phone, each row of tabs starts with a whole word and shows the open tab', async ({ page }) => {
  test.skip(!isPhone(), 'the rows scroll only on a phone');
  const problems = () => page.locator('.k-tabs').evaluateAll((rows) => rows.flatMap((row) => {
    const box = row.getBoundingClientRect();
    const name = row.getAttribute('aria-label');
    const words = (tab: Element) => {
      const range = document.createRange();
      range.selectNodeContents(tab);
      return range.getBoundingClientRect();
    };
    const cut = [...row.children].find((tab) => {
      const { left, right } = words(tab);
      return left < box.left && right > box.left;
    });
    const open = words(row.querySelector('[aria-current], [aria-selected="true"]')!);
    return [
      ...(cut ? [`${name}: "${cut.textContent}" is cut at the left`] : []),
      ...(open.left < box.left || open.right > box.right ? [`${name}: the open tab is out of view`] : []),
    ];
  }));
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await openVersion(page, /Released/);
    await expect.poll(problems, `${width} px`).toEqual([]);
  }
});

test('the wrong file is refused, in both versions', async ({ page }) => {
  await openVersion(page, /Released/);
  await button(page, /^Choose CSV File to Import/).click();
  await button(windowOf(page), /january-prices\.xlsx/).click();
  await expect(page.getByRole('alert')).toContainText("We couldn't use january-prices.xlsx");
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Validate File')).toBeDisabled();
  await button(page, /Second idea/).click();
  await button(page, /^Choose file/).click();
  await button(windowOf(page), /january-prices\.xlsx/).click();
  await expect(page.getByText('Only CSV files are supported')).toBeVisible();
});

test('a file that is still being read when its window closes never arrives', async ({ page }) => {
  await page.addInitScript(() => {
    const read = File.prototype.arrayBuffer;
    const held = new Promise<void>((resolve) => Object.assign(window, { releaseFile: resolve }));
    File.prototype.arrayBuffer = async function () {
      await held;
      return read.call(this);
    };
  });
  await openVersion(page, /Second idea/);
  await button(page, /^Choose file/).click();
  await expect(windowOf(page)).toBeVisible();
  const csv = 'TreezProductId,TreezVariantId,Base Price\nPRD-1001,SKU-2001,31\n';
  await page.getByLabel('A file of your own').setInputFiles({ name: 'late.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.keyboard.press('Escape');
  await expect(windowOf(page)).toHaveCount(0);
  await button(page, /Released/).click();
  await expect(next(page)).toHaveText('Use the sample file');
  await page.evaluate(() => (window as unknown as { releaseFile: () => void }).releaseFile());
  await page.waitForTimeout(1000);
  await expect(next(page)).toHaveText('Use the sample file');
  await expect(page.locator('.r-file')).toHaveCount(0);

  await button(page, /^Choose CSV File to Import/).click();
  await page.getByLabel('A file of your own').setInputFiles({ name: 'late.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.locator('.r-file')).toContainText('late.csv');
});

test('the lists filter, search, and turn their pages', async ({ page }) => {
  const errors = await openImported(page);
  await expect(page.locator('.r-head .k-pill')).toHaveCSS('background-color', 'rgb(252, 200, 162)');
  await expect(page.locator('.r-head .k-pill')).toHaveCSS('height', '32px');
  const note = page.locator('.k-alert--yellow');
  await expect(note).toContainText('1 row failed, 1 partly applied');
  await expect(note).toContainText('The failed row kept its prices. Row 29 changed: Base Price, Lookout Road.');
  await button(page, 'Show Rows With Errors').click();
  await expect(page.getByText('2 of 39 rows')).toBeVisible();
  await expect(page.locator('.k-table tbody td[data-label="Status"]')).toHaveText(['Error', 'Partial']);
  await expect(page.getByText(/^Unchanged: Price Tier\. Failed: Base Price/)).toBeVisible();
  await button(page, 'Remove filter: Error').click();
  await button(page, 'Page 2').click();
  await expect(page.locator('.k-table tbody tr')).toHaveCount(19);

  await page.getByRole('tab', { name: 'Price Changes' }).click();
  await button(page, 'Price Type').click();
  await page.getByRole('option', { name: 'Product tier (3)' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('3 of 25 price changes')).toBeVisible();
  await page.getByLabel('Search price changes').fill('velvet');
  await expect(page.getByText('1 of 25 price changes')).toBeVisible();
  await page.getByLabel('Search price changes').fill('zzz');
  await expect(page.getByText('No price changes match your filters.')).toBeVisible();

  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await expect(page.locator('.k-table tbody tr')).toHaveCount(6);
  await button(page, 'Actions for holiday-prices.csv').click();
  await expect(page.getByRole('menuitem')).toHaveText('Undo Import: Undo is available for 14 days after an import finishes.');
  await page.keyboard.press('Escape');
  await button(page, 'tier-cleanup.csv').click();
  await expect(page.getByText('3 rows failed')).toBeVisible();
  expect(errors).toEqual([]);
});

test('October: the filters, the tier list, and the messages work', async ({ page }) => {
  const errors = await open(page);
  await button(page, 'Apply').click();
  await expect(page.getByText('Please select at least one product')).toBeVisible();
  await page.getByLabel('Select Harbor Fog, 0.5 grams').check();
  await page.getByLabel('Price method').selectOption('Tier');
  await page.getByLabel('Price tier').selectOption('Two for Eighty');
  await button(page, 'Apply').click();
  await expect(page.locator('tr', { hasText: 'Harbor Fog' }).first()).toContainText('Two for Eighty');
  await expect(guide(page)).toContainText('One price is now Two for Eighty');
  await page.getByLabel('Category', { exact: true }).selectOption('Merch');
  await expect(page.locator('.p-table--products tbody tr')).toHaveCount(1);
  await button(page, /^Reset Filters/).click();
  await expect(page.locator('.p-table--products tbody tr')).toHaveCount(8);
  await button(page, 'Page 5').click();
  await expect(page.locator('.p-table--products tbody tr')).toHaveCount(7);
  await button(page, 'Price Update').click();
  await expect(page.getByText('Import Data — Price Updates')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const kind of DOUBLE_PRESSES) {
  test(`a double press on the strip’s button shows one step, not two (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await open(page);
    await expect(next(page)).toHaveText('Do it for me');
    await doublePress(next(page), kind);
    await expect(guide(page)).toContainText('No price per store, no history, no way back.');
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await expect(next(page)).toHaveText('See my second idea');
    await next(page).click();
    await expect(next(page)).toHaveText('Use the sample file');
  });
}

test('two fast presses of Enter on the strip’s button are two steps', async ({ page }) => {
  await open(page);
  await next(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(next(page)).toHaveText('Use the sample file');
});

test('keyboard: the strip keeps the focus, and a window gives it back', async ({ page }) => {
  await open(page);
  await next(page).focus();
  for (const label of ['See my second idea', 'Use the sample file', 'Open History', 'See what was released']) {
    await page.keyboard.press('Enter');
    await expect(next(page)).toHaveText(label);
    await expect(next(page)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(next(page)).toHaveText('Validate the file');
  await page.keyboard.press('Enter');
  await expect(next(page)).toHaveText('Open the spreadsheet');
  await page.keyboard.press('Enter');
  await expect(windowOf(page)).toBeVisible();
  if (!isPhone()) {
    await button(windowOf(page), /^Row 17/).press('Enter');
    await expect(windowOf(page).getByLabel('Row 17, Weir Street - Price')).toBeFocused();
    await expect(windowOf(page).getByLabel('Row 17, Weir Street - Price')).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Escape');
  await expect(windowOf(page)).toHaveCount(0);
  await expect(next(page)).toBeFocused();
});

for (const width of [278, 333, 348, 388, 600, 700, 860, 942, 1038]) {
  test(`the strip keeps its height, and its words fit, through the whole walk: ${width}px`, async ({ page }) => {
    test.skip(!isDesktop(), 'sets its own widths');
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    const tops = new Set<number>();
    const labels: string[] = [];
    while (labels.at(-1) !== 'Start over') {
      await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true');
      labels.push(await next(page).innerText());
      tops.add(await page.locator('.screen').evaluate((screen) => screen.getBoundingClientRect().top));
      if (labels.at(-1) === 'Start over') break;
      await next(page).click();
      if (labels.at(-1) === 'Open the spreadsheet') {
        await button(windowOf(page), 'Fix them for me').click();
        await button(windowOf(page), 'Save and upload').click();
      }
      if (labels.at(-1) === 'Import them') await button(windowOf(page), 'Import').click();
      if (labels.at(-1) === 'Undo it') await button(windowOf(page), 'Undo Import').click();
    }
    expect(labels).toHaveLength(15);
    expect([...tops], `places of the screen at ${width}px`).toHaveLength(1);
  });
}

test('no sideways scroll, on the page or in the demo', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  test.setTimeout(120_000);
  const overflow = (locator: Locator) => locator.evaluate((element) => element.scrollWidth - element.clientWidth);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const frame = page.frameLocator('.demo-panel iframe:visible');
    await expect(frame.locator('astro-island[ssr]')).toHaveCount(0);
    const check = async (state: string) => {
      expect(await overflow(frame.locator('html')), `${state} at ${width}px`).toBeLessThanOrEqual(0);
      expect(await overflow(frame.locator('.p-main, .k-app__main')), `${state}, the screen at ${width}px`).toBeLessThanOrEqual(0);
    };
    await check('October');
    await button(frame, /Second idea/).click();
    await check('December');
    await button(frame, 'History').click();
    await frame.getByText('Price_Update_Export_1.csv').click();
    await check('December, one import');
    await button(frame, /Released/).click();
    await check('step 1');
    await follow(frame, 'Use the sample file');
    await follow(frame, 'Validate the file');
    await expect(frame.getByText('7 of 40 rows need attention')).toBeVisible();
    await check('step 2');
    await frame.getByRole('tab', { name: 'History' }).click();
    await check('History');
    await button(frame, 'winter-menu-refresh.csv').click();
    await check('one import');
    await button(frame, 'Undo Import').click();
    await expect(button(frame, 'Will Revert (8)')).toBeVisible();
    await check('the undo review');
  }
});

test('the screens keep the measured sizes of the originals', async ({ page }) => {
  test.skip(!isDesktop(), 'the originals were measured in one window');
  await page.setViewportSize({ width: 1456, height: 1025 });
  const box = async (locator: Locator) => {
    const top = await page.locator('.screen').evaluate((screen) => screen.getBoundingClientRect().top);
    const { x, y, width, height } = (await locator.boundingBox())!;
    return [x, y - top, width, height].map(Math.round);
  };
  await open(page);
  expect(await box(page.locator('.p-strip'))).toEqual([88, 256, 1344, 74]);
  expect(await box(button(page, 'Apply'))).toEqual([1345, 273, 70, 40]);
  expect((await box(page.locator('.p-table--products tbody tr').first())).slice(1)).toEqual([412, 1342, 57]);
  await button(page, /Second idea/).click();
  expect(await box(page.locator('.p-steps-card'))).toEqual([88, 198, 1344, 546]);
  expect(await box(page.locator('.p-tile').first())).toEqual([88, 768, 660, 160]);
  await page.getByText('Click to generate export').click();
  expect((await box(windowOf(page))).slice(2)).toEqual([400, 304]);
  await page.keyboard.press('Escape');
  await button(page, 'History').click();
  expect((await box(page.locator('.p-table--logs thead th').first())).slice(2)).toEqual([280, 48]);
  expect((await box(page.locator('.p-table--logs tbody tr').first())).slice(2)).toEqual([1342, 53]);
  await button(page, /Released/).click();
  expect((await box(page.locator('.r-card'))).slice(0, 2)).toEqual([124, 301]);
  expect((await box(page.locator('.r-card')))[3]).toBe(571);
  expect((await box(page.locator('.k-upload').first()))).toEqual([208, 430, 472, 64]);
  await page.getByRole('tab', { name: 'History' }).click();
  expect((await box(page.locator('.k-table-wrap'))).slice(0, 2)).toEqual([124, 313]);
  expect((await box(page.locator('.k-table th').nth(1))).slice(0, 4)).toEqual([180, 314, 240, 55]);
  expect((await box(page.locator('.k-table th').nth(4))).slice(0, 3)).toEqual([800, 314, 200]);
});

test('fingers get 44px, and iPhones don’t zoom in on the text boxes', async ({ page }) => {
  test.skip(!isPhone(), 'phone sizes');
  const tooSmall = (min: number) =>
    page.locator('button:visible, input:visible, select:visible').evaluateAll(
      (controls, size) =>
        controls.flatMap((control) => {
          const label = control.closest('label, .p-table--products tr, .p-table--logs tr');
          const heights = [control.getBoundingClientRect().height, label?.getBoundingClientRect().height ?? 0, parseFloat(getComputedStyle(control, '::after').height) || 0];
          const small = Math.max(...heights) < size - 0.5 ? [`${control.textContent || control.getAttribute('aria-label')}: ${Math.max(...heights)}px high`] : [];
          const isTyped = control.matches('input:not([type="checkbox"]), select');
          return isTyped && parseFloat(getComputedStyle(control).fontSize) < 16 ? [...small, `${control.getAttribute('aria-label')}: small text`] : small;
        }),
      min,
    );
  await open(page);
  expect(await tooSmall(MIN_TAP), 'October').toEqual([]);
  await button(page, /Second idea/).click();
  expect(await tooSmall(MIN_TAP), 'December').toEqual([]);
  await button(page, 'History').click();
  expect(await tooSmall(MIN_TAP), 'December, history').toEqual([]);
  await openFailingRows(page);
  expect(await tooSmall(MIN_TAP), 'step 2').toEqual([]);
  await follow(page, 'Open the spreadsheet');
  expect(await tooSmall(MIN_TAP), 'the spreadsheet').toEqual([]);
  await button(windowOf(page), 'Fix them for me').click();
  await button(windowOf(page), 'Save and upload').click();
  await follow(page, 'Import them');
  await button(windowOf(page), 'Import').click();
  await expect(next(page)).toHaveText('Open Price Changes');
  expect(await tooSmall(MIN_TAP), 'one import').toEqual([]);
});

test('reduced motion: nothing moves by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openVersion(page, /Released/);
  await follow(page, 'Use the sample file');
  await follow(page, 'Validate the file');
  await expect(page.locator('.r-spin')).toBeVisible();
  const moving = () => page.evaluate(() => document.getAnimations().length);
  expect(await moving()).toBe(0);
  await follow(page, 'Open the spreadsheet');
  expect(await moving()).toBe(0);
});

test('nothing shifts while it loads, and Roboto is ready before the released page shows', async ({ page }) => {
  await delayScripts(page);
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  const errors = await open(page);
  expect(await layoutShift(page)).toBe(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await button(page, /Released/).click();
  await expect(page.getByText('Loading the released page…')).toBeVisible();
  await expect(page.getByText('Upload your pricing file')).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('500 14px Roboto') && document.fonts.check('400 14px Roboto'))).toBe(true);
  expect(errors).toEqual([]);
});

test('the released page says so when it can’t load, and tries again', async ({ page }) => {
  await open(page);
  await page.route('**/BulkPriceUpdate*.js', (route) => route.abort());
  await button(page, /Released/).click();
  await expect(page.getByRole('alert')).toContainText('The released page didn’t load.');
  await page.unroute('**/BulkPriceUpdate*.js');
  await button(page, 'Try again').click();
  await expect(page.getByText('Upload your pricing file')).toBeVisible();
});

function watchWeight(page: Page) {
  const responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  return async () => {
    const parts = await Promise.all(responses.splice(0).map(async (response) => ({ path: new URL(response.url()).pathname, bytes: gzipSync(await response.body(), { level: 9 }).length })));
    return { total: parts.reduce((sum, { bytes }) => sum + bytes, 0), list: parts.map(({ path, bytes }) => `${bytes} ${path}`).join('\n') };
  };
}

test('the first load stays small, the released page comes later, and it is ready in a second on fast 4G', async ({ page }) => {
  test.skip(!isDesktop(), 'weight does not depend on width');
  const weight = watchWeight(page);
  await open(page);
  await page.waitForLoadState('networkidle');
  const first = await weight();
  expect(first.total, first.list).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  expect(first.list).not.toMatch(RELEASED_SCRIPT);
  expect(first.list).not.toContain('roboto');
  await button(page, /Released/).click();
  await expect(page.getByText('Upload your pricing file')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const later = await weight();
  expect(later.list).toMatch(RELEASED_SCRIPT);
  expect(later.list).toContain('roboto-400');
  expect(later.list).toContain('roboto-500');
  console.log(`Bulk first ${first.total} B, later ${later.total} B, spare ${LATER_MAX_GZIP_BYTES - first.total - later.total} B`);
  expect(first.total + later.total, later.list).toBeLessThanOrEqual(LATER_MAX_GZIP_BYTES);
  test.info().annotations.push({ type: 'weight', description: `first ${first.total} bytes, then ${later.total}` });

  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.setCacheDisabled', { cacheDisabled: true });
  await client.send('Network.emulateNetworkConditions', FAST_4G);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const island = document.querySelector('astro-island');
      if (island && !island.hasAttribute('ssr') && !('__readyAt' in window)) Object.assign(window, { __readyAt: performance.now() });
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  const times: number[] = [];
  for (let run = 0; run < 3; run += 1) {
    await page.goto(DEMO);
    await expect.poll(() => page.evaluate(() => '__readyAt' in window)).toBe(true);
    times.push(await page.evaluate(() => (window as unknown as { __readyAt: number }).__readyAt));
  }
  expect(Math.min(...times), `ready after ${times.map(Math.round).join(', ')} ms`).toBeLessThan(READY_MAX_MS);
  test.info().annotations.push({ type: 'ready', description: times.map(Math.round).join(', ') });
});
