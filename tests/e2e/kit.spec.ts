import { expect, test, type Locator, type Page } from '@playwright/test';
import { AA_MARK, AA_TEXT, contrastOf } from './helpers/contrast';
import { delayScripts, layoutShift } from './layout-shift';

const URL = '/demos/kit/';
const WIDTHS = [320, 360, 390, 430, 640, 641, 768, 960, 1024, 1440];
const MIN_TAP = 44;
const FONT_DELAY_MS = 1000;

const products = (page: Page) => page.locator('#products');
const brands = (page: Page) => page.locator('#brands');
const openDialog = (page: Page) => page.locator('dialog[open]');
const isPhone = () => test.info().project.name === 'phone';

async function open(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(URL);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

async function openRowMenu(page: Page, name: string) {
  const button = brands(page).getByRole('button', { name: `More actions for ${name}`, exact: true });
  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  return button;
}

test('loads clean, stays out of search engines, and moves nothing', async ({ page }) => {
  await delayScripts(page);
  const errors = await open(page);
  expect(await layoutShift(page)).toBe(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const fonts = await page.evaluate(() => [...document.fonts].filter((font) => font.family === 'Roboto' && font.status === 'loaded').map((font) => font.weight));
  expect(fonts.toSorted()).toEqual(['400', '500', '600', '700']);
  expect(errors).toEqual([]);
});

test('a late font moves nothing', async ({ page }) => {
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, FONT_DELAY_MS));
    await route.continue();
  });
  await page.goto(URL);
  await page.waitForTimeout(FONT_DELAY_MS);
  expect(await layoutShift(page)).toBe(0);
});

test('never scrolls sideways, with or without a dialog', async ({ page }) => {
  await open(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await openRowMenu(page, 'Copper Kettle');
  const menu = (await page.getByRole('menu').boundingBox())!;
  expect(menu.x + menu.width).toBeLessThanOrEqual(320);
  await page.getByRole('menuitem', { name: 'Reassign' }).click();
  const dialog = (await openDialog(page).boundingBox())!;
  expect(dialog.x).toBeGreaterThanOrEqual(0);
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(320);
});

test.describe('the row menu and the dialog', () => {
  test('the keyboard opens the menu, moves in it, and leaves it', async ({ page }) => {
    await open(page);
    const button = brands(page).getByRole('button', { name: 'More actions for Ember Acre' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Reassign' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('menuitem', { name: 'Deactivate' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
    await page.keyboard.press('r');
    await expect(page.getByRole('menuitem', { name: 'Reassign' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test('a press outside closes the menu', async ({ page }) => {
    await open(page);
    await openRowMenu(page, 'Ember Acre');
    await brands(page).getByText('Results').click();
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('the dialog keeps the focus, and gives it back to the three dots', async ({ page }) => {
    await open(page);
    const button = await openRowMenu(page, 'Copper Ketle');
    await page.getByRole('menuitem', { name: 'Reassign' }).click();
    const dialog = openDialog(page);
    await expect(dialog).toHaveAccessibleName('Reassign Brand Copper Ketle');
    const isInside = () => dialog.evaluate((element) => element.contains(document.activeElement));
    for (let step = 0; step < 6; step++) {
      await page.keyboard.press('Tab');
      expect(await isInside(), `Tab ${step + 1}`).toBe(true);
    }
    for (let step = 0; step < 6; step++) {
      await page.keyboard.press('Shift+Tab');
      expect(await isInside(), `Shift+Tab ${step + 1}`).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test('Escape closes the list in a dialog first, and then the dialog', async ({ page }) => {
    await open(page);
    await openRowMenu(page, 'Copper Ketle');
    await page.getByRole('menuitem', { name: 'Reassign' }).click();
    const drop = openDialog(page).getByRole('button', { name: 'Reassign to' });
    await drop.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Copper Kettle' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(openDialog(page)).toHaveCount(1);
    await expect(drop).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
  });

  test('a choice turns Confirm on, and the message bar says what happened', async ({ page }) => {
    await open(page);
    await openRowMenu(page, 'Copper Ketle');
    await page.getByRole('menuitem', { name: 'Reassign' }).click();
    const confirm = openDialog(page).getByRole('button', { name: 'Confirm' });
    await expect(confirm).toBeDisabled();
    await openDialog(page).getByRole('button', { name: 'Reassign to' }).click();
    await page.getByRole('option', { name: 'Quillbright' }).click();
    await expect(openDialog(page).getByRole('button', { name: 'Reassign to' })).toHaveText('Quillbright');
    await confirm.click();
    await expect(page.getByText('Copper Ketle reassigned to Quillbright')).toBeVisible();
    await expect(brands(page).getByText('4 Results')).toBeVisible();
  });

  test('a press on the dimmed page closes the dialog, and a press inside does not', async ({ page }) => {
    await open(page);
    await openRowMenu(page, 'Copper Ketle');
    await page.getByRole('menuitem', { name: 'Reassign' }).click();
    await openDialog(page).getByText('This action cannot be undone.').click();
    await expect(openDialog(page)).toHaveCount(1);
    await page.mouse.click(10, 10);
    await expect(openDialog(page)).toHaveCount(0);
  });
});

test('the drawer opens for a row, and leaves the page in use where there is room', async ({ page }) => {
  await open(page);
  await products(page).getByRole('button', { name: 'Gravel Fox', exact: true }).click();
  await expect(openDialog(page)).toHaveAccessibleName('Gravel Fox');
  if (isPhone()) {
    await expect.poll(async () => (await openDialog(page).boundingBox())!.x).toBe(0);
    const { height, width } = (await openDialog(page).boundingBox())!;
    expect({ height, width }).toEqual({ height: page.viewportSize()!.height, width: 390 });
  } else if (page.viewportSize()!.width > 1200) {
    await products(page).getByRole('button', { name: 'Lemon Static', exact: true }).click();
    await expect(openDialog(page)).toHaveAccessibleName('Lemon Static');
  }
  const tab = openDialog(page).getByRole('tab', { name: 'SKU' });
  await tab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(openDialog(page).getByRole('tab', { name: 'Pricing' })).toBeFocused();
  await expect(openDialog(page).getByRole('tab', { name: 'Pricing' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(openDialog(page)).toHaveCount(0);
});

test('filters, search, and Reset change the list and its count', async ({ page }) => {
  await open(page);
  const app = products(page);
  await app.getByRole('button', { name: 'Brand', exact: true }).click();
  await page.getByRole('option', { name: 'Little Comet' }).click();
  await page.getByRole('option', { name: 'Quillbright' }).click();
  await page.keyboard.press('Escape');
  await expect(app.getByText('4 Results')).toBeVisible();
  await app.getByRole('button', { name: 'Remove filter: Quillbright' }).click();
  await expect(app.getByText('2 Results')).toBeVisible();
  await app.getByLabel('Search products').fill('zzz');
  await expect(app.getByText('No products found')).toBeVisible();
  await app.getByLabel('Search products').fill('');
  await app.getByRole('button', { name: 'Reset Filters' }).click();
  await expect(app.getByText('14 Results')).toBeVisible();
});

test('removing a filter with the keyboard puts the focus on the filter it came from', async ({ page }) => {
  await open(page);
  const app = products(page);
  const brand = app.getByRole('button', { name: /^(\d+ )?Brand$/ });
  await brand.click();
  await page.getByRole('option', { name: 'Little Comet' }).click();
  await page.getByRole('option', { name: 'Quillbright' }).click();
  await page.keyboard.press('Escape');
  await app.getByRole('button', { name: 'Remove filter: Quillbright' }).focus();
  await page.keyboard.press('Enter');
  await expect(app.getByRole('button', { name: 'Remove filter: Quillbright' })).toHaveCount(0);
  await expect(brand).toBeFocused();
  await app.getByRole('button', { name: 'Remove filter: Little Comet' }).focus();
  await page.keyboard.press('Enter');
  await expect(brand).toBeFocused();
});

test('sorting works from the header, and on a phone from the drop-down', async ({ page }) => {
  await open(page);
  const app = products(page);
  const names = app.locator('.k-name');
  if (isPhone()) await app.getByLabel('Sort by').selectOption('name ascending');
  else await app.getByRole('columnheader', { name: 'Product' }).getByRole('button').click();
  await expect(names.first()).toHaveText('Campfire Pre-Roll');
  await expect(app.locator('th[aria-sort]')).toHaveAttribute('aria-sort', 'ascending');
});

test('on a phone, the Tab key skips the hidden table head', async ({ page }) => {
  await page.setViewportSize({ width: 348, height: 675 });
  await open(page);
  await products(page).getByLabel('Sort by').focus();
  for (let stop = 1; stop <= 4; stop += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement!;
      const { width, height } = element.getBoundingClientRect();
      return { name: element.getAttribute('aria-label') ?? element.textContent, isInHead: !!element.closest('thead'), size: Math.min(width, height) };
    });
    expect(focused.isInHead, `stop ${stop}: ${focused.name}`).toBe(false);
    expect(focused.size, `stop ${stop}: ${focused.name}`).toBeGreaterThan(1);
  }
});

test('checkboxes in the table: one, some, all', async ({ page }) => {
  await open(page);
  test.skip(isPhone(), 'the cards have no header row to check them all');
  const all = products(page).getByLabel('Select all');
  const isMixed = () => all.evaluate((box: HTMLInputElement) => box.indeterminate);
  expect(await isMixed()).toBe(true);
  await all.check();
  await expect(products(page).locator('tbody tr.is-checked')).toHaveCount(10);
  await products(page).getByLabel('Select Lemon Static').uncheck();
  await expect.poll(isMixed).toBe(true);
});

test('a page with a fixed head and foot scrolls only its middle, and a finished step goes back', async ({ page }) => {
  await open(page);
  const app = page.locator('#migration');
  const main = app.getByRole('main');
  await expect(app.getByText('Marble Otter')).toHaveCount(1);
  await expect(app.locator('.k-side-item[aria-current]')).toHaveCount(0);
  expect(await main.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
  expect(await main.getAttribute('tabindex')).toBeNull();
  const middle = app.getByRole('region', { name: 'Migration details' });
  const next = app.getByRole('button', { name: 'Next' });
  await next.scrollIntoViewIfNeeded();
  const before = (await next.boundingBox())!.y;
  await middle.evaluate((element) => element.scrollTo({ top: 300 }));
  expect(await middle.evaluate((element) => element.scrollTop)).toBe(300);
  expect((await next.boundingBox())!.y).toBe(before);

  await expect(app.getByRole('button', { name: 'Setup' })).toHaveCount(0);
  await next.click();
  await expect(app.locator('li[aria-current="step"]')).toContainText('Review');
  await app.getByRole('button', { name: 'Setup done' }).click();
  await expect(app.locator('li[aria-current="step"]')).toContainText('Setup');
});

test('the side bar opens the pages that the demo gives it, and the rest is a picture', async ({ page }) => {
  await open(page);
  test.skip(isPhone(), 'a phone has no side bar');
  const bar = page.locator('#migration').getByRole('navigation', { name: 'Side bar' });
  await expect(bar.getByRole('button')).toHaveCount(2);
  await bar.getByRole('button', { name: 'Discounts' }).click();
  await expect(bar.getByRole('button', { name: 'Discounts' })).toHaveAttribute('aria-current', 'page');
  await bar.getByRole('button', { name: 'Catalog' }).click();
  await expect(bar.locator('[aria-current]')).toHaveCount(1);
  await expect(bar.getByRole('button', { name: 'Catalog' })).toHaveAttribute('aria-current', 'page');
  await expect(products(page).locator('.k-sidebar button')).toHaveCount(0);
});

test('the question mark opens help at every width', async ({ page }) => {
  await open(page);
  const help = page.locator('#migration').getByRole('button', { name: 'Help' });
  for (const width of [320, 700, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await help.click();
    await expect(openDialog(page)).toHaveAccessibleName('Help');
    await page.keyboard.press('Escape');
    await expect(help).toBeFocused();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
});

test('in a low window, showing a control never scrolls the top bar away', async ({ page }) => {
  await open(page);
  const app = products(page).locator('.k-app');
  await app.evaluate((element) => (element as HTMLElement).style.setProperty('--k-app-height', '480px'));
  await app.locator('.k-side-item').last().evaluate((item) => item.scrollIntoView());
  await app.locator('.k-page').last().evaluate((item) => item.scrollIntoView());
  expect(await app.evaluate((element) => element.scrollTop)).toBe(0);
  const gap = await app.evaluate((element) => element.querySelector('.k-topbar')!.getBoundingClientRect().top - element.getBoundingClientRect().top);
  expect(gap).toBe(0);
});

test('the Need Help tab can be a picture, as on the real pages', async ({ page }) => {
  await open(page);
  test.skip(isPhone(), 'a phone has no room for it');
  const tab = products(page).locator('.k-help-tab');
  await expect(tab).toBeVisible();
  await expect(tab).toHaveAttribute('aria-hidden', 'true');
  expect(await tab.evaluate((element) => element.tagName)).toBe('SPAN');
});

test('details open under one row, and under all of them', async ({ page }) => {
  await open(page);
  const app = products(page);
  await app.getByRole('button', { name: 'Show details of Gravel Fox' }).click();
  await expect(app.getByText('1 sizes of Gravel Fox.')).toBeVisible();
  test.skip(isPhone(), 'the cards have no header row to open them all');
  await app.getByRole('button', { name: 'Show all details' }).click();
  await expect(app.locator('tr.is-detail')).toHaveCount(10);
  await app.getByRole('button', { name: 'Show all details' }).click();
  await expect(app.locator('tr.is-detail')).toHaveCount(0);
});

test('a tooltip opens on focus, and Escape hides it', async ({ page }) => {
  await open(page);
  const button = page.getByRole('button', { name: 'About the menu name' });
  await button.focus();
  const note = page.getByRole('tooltip');
  await expect(note).toBeVisible();
  await expect.poll(async () => Math.round((await button.boundingBox())!.y - (await note.boundingBox())!.y - (await note.boundingBox())!.height)).toBe(6);
  await expect(button).toHaveAccessibleDescription('The name that shoppers see on the menu.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
});

test('a tooltip stays while the pointer is on it, and goes when the pointer leaves', async ({ page }) => {
  test.skip(isPhone(), 'a finger does not hover');
  await open(page);
  const button = page.getByRole('button', { name: 'About the menu name' });
  await button.hover();
  const note = page.getByRole('tooltip');
  await expect(note).toBeVisible();
  const [from, to] = [(await button.boundingBox())!, (await note.boundingBox())!];
  const x = from.x + from.width / 2;
  for (let y = from.y + from.height / 2; y > to.y + to.height / 2; y -= 1) await page.mouse.move(x, y);
  await expect(note).toBeVisible();
  await page.mouse.move(to.x + 4, to.y + 4);
  await expect(note).toBeVisible();
  await page.mouse.move(to.x - 40, to.y - 40);
  await expect(note).toBeHidden();
  await button.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await button.hover();
  await page.mouse.move(to.x - 40, to.y - 40);
  await expect(note).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
});

test('an empty check box and a red button are easy to see', async ({ page }) => {
  await open(page);
  const border = page.locator('input.k-box:not(:checked):not(:disabled)').first();
  await border.evaluate((box) => { box.style.color = getComputedStyle(box).borderTopColor; });
  expect(await contrastOf(border), 'edge of an empty box').toBeGreaterThanOrEqual(AA_MARK);
  const red = page.locator('.k-btn--danger:visible').first();
  expect(await contrastOf(red), 'red button').toBeGreaterThanOrEqual(AA_TEXT);
});

test('Escape hides a tooltip that opened by hover alone', async ({ page }) => {
  test.skip(isPhone(), 'a finger does not hover');
  await open(page);
  await page.getByRole('button', { name: 'About the menu name' }).hover();
  const note = page.getByRole('tooltip');
  await expect(note).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
});

test('check marks and search hints are easy to see', async ({ page }) => {
  await open(page);
  const boxes = products(page).locator('tbody .k-check');
  await boxes.first().check();
  expect(await contrastOf(boxes.first(), 'mark'), 'check mark').toBeGreaterThanOrEqual(AA_MARK);
  const all = products(page).locator('thead .k-check');
  if (await all.isVisible()) expect(await contrastOf(all, 'mark'), 'partly checked').toBeGreaterThanOrEqual(AA_MARK);
  expect(await contrastOf(products(page).locator('.k-search input').first(), 'placeholder'), 'search hint').toBeGreaterThanOrEqual(AA_TEXT);
});

test('a table that opens later keeps its widths, its height, and its pinned columns', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Show the table' }).click();
  const box = page.getByRole('region', { name: 'Late table' });
  const widthOf = async (name: string) => (await box.getByRole('columnheader', { name }).boundingBox())!.width;
  expect((await box.boundingBox())!.height).toBe(200);
  expect(await box.locator('table').evaluate((table) => table.getBoundingClientRect().width)).toBe(1500);
  const cells = await box.locator('th').evaluateAll((all) => all.slice(0, 2).map((cell) => cell.getBoundingClientRect().width));
  expect(cells).toEqual([50, 56]);
  expect(await widthOf('Row')).toBe(70);
  expect(await widthOf('Name')).toBe(150);
  await box.evaluate((element) => element.scrollTo({ left: 200 }));
  const left = (await box.boundingBox())!.x;
  const edges = await box.locator('th.is-pinned').evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().x));
  expect(edges.map((edge) => edge - left)).toEqual([0, 50, 106, 176]);
  await expect(box.getByRole('button', { name: 'Show all details' })).toHaveCount(0);
  await expect(box.getByRole('columnheader', { name: 'Details' })).toHaveCount(1);
});

test('pinned columns stay while the others scroll', async ({ page }) => {
  await open(page);
  const grid = page.getByRole('region', { name: 'Wide grid' });
  const name = grid.getByRole('columnheader', { name: 'Name' });
  await grid.scrollIntoViewIfNeeded();
  const before = (await name.boundingBox())!.x;
  await grid.evaluate((element) => element.scrollTo({ left: 200 }));
  expect((await name.boundingBox())!.x).toBeCloseTo(before, 0);
  expect((await grid.getByRole('columnheader', { name: 'City' }).boundingBox())!.x).toBeLessThan(before + 150);
});

test('nothing moves when the visitor asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await products(page).getByRole('button', { name: 'Gravel Fox', exact: true }).click();
  await products(page).getByRole('button', { name: 'View History Log' }).click();
  await expect(openDialog(page)).toHaveCount(2);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('on a phone, every control has room for a finger', async ({ page }) => {
  test.skip(!isPhone(), 'phones only');
  await open(page);
  const boxes = (scope: Locator, selector: string) =>
    scope.locator(selector).evaluateAll((elements) => elements.filter((element) => element.checkVisibility()).map((element) => element.getBoundingClientRect().toJSON() as DOMRect));
  const parts = page.locator('#products, #brands, #buttons, #filters');
  for (const selector of ['.k-btn', '.k-filter', '.k-applied:not(.k-applied--fixed)', '.k-reset', '.k-search', '.k-search input', '.k-page:not(.k-page--gap)', '.k-tab']) {
    for (const { height } of await boxes(parts, selector)) expect(height, selector).toBeGreaterThanOrEqual(MIN_TAP);
  }
  for (const { width } of await boxes(parts, '.k-page:not(.k-page--gap)')) expect(width, '.k-page width').toBeGreaterThanOrEqual(MIN_TAP);
  const reach = await products(page).locator('.k-check').nth(1).evaluate((box) => {
    const { left, top } = box.getBoundingClientRect();
    return document.elementFromPoint(left - 12, top - 12) === box;
  });
  expect(reach).toBe(true);
});

const THIN_LINES = 1;

test.describe('the real sizes', () => {
  test.use({ viewport: { width: 1456, height: 811 } });
  test.beforeEach(async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'measured at one width');
    await open(page);
  });

  type Box = Partial<Record<'x' | 'y' | 'width' | 'height', number>>;
  async function expectBox(target: Locator, box: Box, name: string, origin = { x: 0, y: 0 }) {
    const real = await target.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    });
    const measured = { ...real, x: real.x - origin.x, y: real.y - origin.y };
    for (const [side, value] of Object.entries(box)) {
      expect(Math.abs(measured[side as keyof typeof measured] - value), `${name}: ${side} is ${measured[side as keyof typeof measured]}, not ${value}`).toBeLessThanOrEqual(1);
    }
  }
  async function settled(dialog: Locator) {
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate((element) => element.getAnimations().length)).toBe(0);
  }
  const styleOf = (target: Locator, names: string[]) =>
    target.evaluate((element, keys) => Object.fromEntries(keys.map((key) => [key, getComputedStyle(element).getPropertyValue(key)])), names);
  const originOf = (page: Page, id: string) =>
    page.locator(`${id} .k-app`).evaluate((element) => {
      element.scrollIntoView();
      const { x, y } = element.getBoundingClientRect();
      return { x, y };
    });

  test('the product page', async ({ page }) => {
    const app = products(page);
    const origin = await originOf(page, '#products');
    const boxes: [string, Locator, Box][] = [
      ['tab "Products"', app.locator('.k-topbar .k-tab').nth(0), { x: 120, y: 0, width: 87, height: 64 }],
      ['tab "Manage"', app.locator('.k-topbar .k-tab').nth(4), { x: 482, y: 0, width: 81, height: 64 }],
      ['avatar', app.locator('.k-avatar'), { x: 1406, y: 14, width: 36, height: 36 }],
      ['active side bar item', app.locator('.k-side-item[aria-current]'), { x: 0, y: 186, width: 58, height: 50 }],
      ['store picker', app.locator('.k-side-item--picker .k-icon').nth(1), { x: 12, y: 501, width: 34, height: 34 }],
      ['settings', app.locator('.k-side-item').last(), { x: 0, y: 753, width: 58, height: 50 }],
      ['"Export Catalog"', app.getByRole('button', { name: 'Export Catalog' }), { y: 80, width: 147, height: 40 }],
      ['"Add Product"', app.getByRole('button', { name: 'Add Product' }), { y: 80, width: 128, height: 40 }],
      ['filter "Category"', app.getByRole('button', { name: 'Category', exact: true }), { x: 130, y: 156, width: 109 - THIN_LINES, height: 37 }],
      ['applied filter', app.locator('.k-applied').first(), { x: 130, width: 62, height: 32 }],
      ['"Reset Filters"', app.locator('.k-reset'), { width: 118, height: 32 }],
      ['search box', app.locator('.k-search'), { width: 252, height: 40 }],
      ['header row', app.locator('thead tr'), { x: 110, height: 55 }],
      ['first row', app.locator('tbody tr').first(), { x: 110, height: 52 }],
      ['checkbox', app.locator('tbody .k-check').first(), { x: 126, width: 18, height: 18 }],
      ['details button', app.locator('thead .k-icon-btn').first(), { x: 170, width: 28, height: 28 }],
      ['size "3.5 g"', app.locator('tbody .k-size').first(), { width: 55, height: 32 }],
      ['previous page', app.locator('.k-page').first(), { x: 169, width: 32, height: 32 }],
      ['page 1', app.locator('.k-page').nth(1), { x: 227, width: 32, height: 32 }],
    ];
    for (const [name, target, box] of boxes) await expectBox(target, box, name, origin);
  });

  test('the brand page, its menu, and its dialog', async ({ page }) => {
    const app = brands(page);
    const origin = await originOf(page, '#brands');
    const boxes: [string, Locator, Box][] = [
      ['tab "Categories"', app.getByRole('tab', { name: 'Categories', exact: true }), { x: 124, y: 64, height: 48 }],
      ['tab "Subcategories"', app.getByRole('tab', { name: 'Subcategories' }), { width: 123, height: 48 }],
      ['"My Brands"', app.getByRole('tab', { name: 'My Brands' }), { x: 124, y: 129, width: 98, height: 48 }],
      ['"Add Brand"', app.getByRole('button', { name: 'Add Brand' }), { x: 1310, y: 133, width: 114, height: 40 }],
      ['filter "Status"', app.getByRole('button', { name: '1 Status' }), { x: 124, y: 209, width: 111 - THIN_LINES, height: 32 }],
      ['applied "Active"', app.getByRole('button', { name: 'Remove filter: Active' }), { y: 209, width: 81, height: 32 }],
      ['search box', app.locator('.k-search'), { x: 1136, y: 261, width: 288, height: 40 }],
      ['table', app.locator('.k-table-wrap'), { x: 124, y: 305 }],
      ['page 1', app.locator('.k-page').nth(1), { x: 235, width: 32, height: 32 }],
    ];
    for (const [name, target, box] of boxes) await expectBox(target, box, name, origin);

    const dots = await openRowMenu(page, 'Copper Kettle');
    const anchor = (await dots.boundingBox())!;
    const menu = page.getByRole('menu');
    await expectBox(menu, { x: 0, y: 32, width: 162, height: 138 }, 'menu', anchor);
    await expectBox(menu.getByRole('menuitem').nth(1), { x: 1, y: 81, width: 160, height: 40 }, 'second line', anchor);
    expect(await styleOf(menu, ['border-radius', 'border-top-color', 'box-shadow'])).toEqual({
      'border-radius': '8px',
      'border-top-color': 'rgb(230, 230, 230)',
      'box-shadow': 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px',
    });

    await menu.getByRole('menuitem', { name: 'Reassign' }).click();
    const dialog = openDialog(page);
    const parts: [string, Locator, Box][] = [
      ['dialog', dialog, { x: 462, y: 252, width: 532, height: 308 }],
      ['title', dialog.getByRole('heading'), { x: 486, y: 276, height: 32 }],
      ['close', dialog.getByRole('button', { name: 'Close' }), { x: 922, y: 268, width: 48, height: 48 }],
      ['first line', dialog.locator('p').first(), { x: 486, y: 332, width: 484, height: 24 }],
      ['drop-down', dialog.locator('.k-select'), { x: 486, y: 372, width: 484, height: 56 }],
      ['its label', dialog.locator('label'), { x: 498, y: 388, height: 23 }],
      ['its arrow', dialog.locator('.k-field > .k-icon'), { x: 941, y: 388, width: 20, height: 20 }],
      ['warning', dialog.locator('.k-dialog__warning'), { x: 486, y: 444, height: 24 }],
      ['"Cancel"', dialog.getByRole('button', { name: 'Cancel' }), { x: 772, y: 496, width: 91, height: 40 }],
      ['"Confirm"', dialog.getByRole('button', { name: 'Confirm' }), { x: 873, y: 496, width: 97, height: 40 }],
    ];
    await settled(dialog);
    for (const [name, target, box] of parts) await expectBox(target, box, name);
    expect(await styleOf(dialog, ['border-radius', 'background-color', 'box-shadow'])).toEqual({
      'border-radius': '28px',
      'background-color': 'rgb(255, 255, 255)',
      'box-shadow': 'rgba(0, 0, 0, 0.2) 0px 11px 15px -7px, rgba(0, 0, 0, 0.14) 0px 24px 38px 3px, rgba(0, 0, 0, 0.12) 0px 9px 46px 8px',
    });
    expect(await styleOf(dialog.locator('.k-dialog__warning'), ['color', 'font-size'])).toEqual({ color: 'rgb(218, 80, 80)', 'font-size': '16px' });
    expect(await styleOf(dialog.getByRole('heading'), ['font-size', 'font-weight', 'line-height'])).toEqual({ 'font-size': '23.008px', 'font-weight': '400', 'line-height': '32px' });
  });

  test('the drawer and the side panel', async ({ page }) => {
    await originOf(page, '#products');
    await products(page).getByRole('button', { name: 'Gravel Fox', exact: true }).click();
    const drawer = page.locator('dialog.k-drawer[open]');
    await settled(drawer);
    await expectBox(drawer, { x: 605, y: 0, width: 851, height: 811 }, 'drawer');
    await expectBox(drawer.locator('.k-drawer__title'), { x: 643, y: 24, height: 27 }, 'drawer title');
    await expectBox(drawer.locator('.k-segments'), { x: 606, y: 88, height: 68 }, 'round buttons');
    await expectBox(drawer.locator('.k-drawer__foot'), { x: 606, y: 738, width: 850, height: 73 }, 'drawer footer');
    await expectBox(drawer.getByRole('button', { name: 'Save' }), { y: 755, width: 72, height: 40 }, '"Save"');
    await drawer.getByRole('button', { name: 'View History Log' }).click();
    await settled(page.locator('dialog.k-panel[open]'));
    await expectBox(page.locator('dialog.k-panel[open]'), { x: 590, y: 0, width: 866, height: 811 }, 'history log');
  });

  test('the parts that stand alone', async ({ page }) => {
    const part = (id: string) => page.locator(`#${id}`);
    const boxes: [string, Locator, Box][] = [
      ['short button', part('buttons').getByRole('button', { name: 'Add Price Tier' }), { width: 140, height: 35 }],
      ['text button', part('buttons').getByRole('button', { name: 'View History Log' }), { width: 141, height: 40 }],
      ['text button with a plus', part('buttons').getByRole('button', { name: 'Additional Filter' }).first(), { width: 154, height: 40 }],
      ['"Clear Filters"', part('filters').getByRole('button', { name: 'Clear Filters' }), { width: 115, height: 32 }],
      ['"State"', part('filters').getByRole('button', { name: 'State', exact: true }), { width: 77 - THIN_LINES, height: 32 }],
      ['yellow chip', part('chips').getByText('Line Item'), { width: 83, height: 32 }],
      ['pink chip', part('chips').getByText('Cart'), { width: 51, height: 32 }],
      ['"Completed"', part('chips').getByText('Completed', { exact: true }), { width: 80, height: 24 }],
      ['"Active"', part('chips').locator('.k-status'), { width: 72, height: 20 }],
      ['text field', part('fields').locator('input').first(), { height: 52 }],
      ['drop-down', part('fields').locator('.k-select').first(), { height: 52 }],
      ['checkbox', part('checks').locator('.k-box').first(), { width: 20, height: 20 }],
      ['switch', part('checks').locator('.k-switch').first(), { width: 40, height: 20 }],
      ['upload tile', part('uploads').locator('.k-upload').first(), { width: 472, height: 64 }],
      ['step', part('steps').locator('.k-steps:not(.k-steps--dark) .k-step-dot').first(), { width: 32, height: 32 }],
      ['dark step', part('steps').locator('.k-steps--dark .k-step-dot').first(), { width: 28, height: 28 }],
      ['help menu', part('help').locator('.k-help'), { width: 620, height: 611 }],
      ['start card', part('help').locator('.k-walk'), { width: 250, height: 165.5 }],
      ['dark tooltip', part('help').locator('.k-tip'), { width: 380, height: 107.5 }],
    ];
    for (const [name, target, box] of boxes) await expectBox(target, box, name);
    const done = part('steps').locator('.k-steps--dark .is-done');
    expect(await styleOf(done.locator('.k-step-dot'), ['background-color', 'color'])).toEqual({ 'background-color': 'rgb(169, 224, 121)', color: 'rgb(26, 64, 7)' });
    const lines = part('steps').locator('.k-step-line');
    expect(await styleOf(lines.nth(0), ['background-color'])).toEqual({ 'background-color': 'rgb(169, 224, 121)' });
    expect(await styleOf(lines.nth(1), ['background-color'])).toEqual({ 'background-color': 'rgb(230, 230, 230)' });
    const label = part('steps').getByText('Review', { exact: true });
    expect(await styleOf(label, ['font-size', 'line-height', 'font-weight'])).toEqual({ 'font-size': '11px', 'line-height': '16px', 'font-weight': '500' });
    const rows = await part('stores').locator('tbody tr').evaluateAll((all) => all.map((row) => Math.round(row.getBoundingClientRect().height)));
    expect(rows).toEqual([52, 53]);
    await expectBox(part('chips').locator('.k-tag').first(), { width: 104 - THIN_LINES, height: 32 }, 'outlined chip');
    expect(await styleOf(part('chips').locator('.k-tag').first(), ['border-top-style', 'border-top-color', 'border-radius', 'color'])).toEqual({ 'border-top-style': 'solid', 'border-top-color': 'rgb(191, 191, 191)', 'border-radius': '12px', color: 'rgb(15, 23, 9)' });
    expect(await styleOf(page.getByRole('region', { name: 'Wide grid' }).locator('th span').first(), ['text-overflow'])).toEqual({ 'text-overflow': 'ellipsis' });
    const states = await Promise.all(['Completed', 'Processing', 'Completed with Errors'].map((name) => styleOf(part('chips').getByText(name, { exact: true }), ['background-color'])));
    expect(states.map((state) => state['background-color'])).toEqual(['rgb(219, 245, 179)', 'rgb(207, 221, 237)', 'rgb(255, 243, 225)']);
    const colors = await Promise.all(['Line Item', 'Cart'].map((name) => styleOf(part('chips').getByText(name), ['background-color'])));
    expect(colors.map((color) => color['background-color'])).toEqual(['rgb(251, 241, 207)', 'rgb(241, 217, 217)']);
  });
});

test('on a phone, the top bar shows the current tab, and no tab is cut', async ({ page }) => {
  await open(page);
  for (const width of [320, 390, 640]) {
    await page.setViewportSize({ width, height: 800 });
    for (const app of [products(page), brands(page)]) {
      const bar = app.locator('.k-topbar__left');
      const seen = await bar.evaluate((left) => {
        const room = left.getBoundingClientRect();
        return [...left.querySelectorAll('span.k-tab')].flatMap((tab) => {
          const box = tab.getBoundingClientRect();
          if (box.top >= room.bottom || box.left >= room.right) return [];
          return [{ isCurrent: tab.hasAttribute('aria-current'), isWhole: box.right <= room.right + 0.5 && box.bottom <= room.bottom + 0.5 }];
        });
      });
      expect(seen.some(({ isCurrent }) => isCurrent), `current at ${width}`).toBe(true);
      expect(seen.every(({ isWhole }) => isWhole), `whole at ${width}`).toBe(true);
    }
  }
});
