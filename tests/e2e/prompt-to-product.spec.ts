import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page, type Request, type Response } from '@playwright/test';
import { AA_TEXT, contrastOf } from './helpers/contrast';
import { firstLoad, sentBytes, watchReady } from './helpers/demo-weight';
import { layoutShift, delayScripts } from './layout-shift';

const DEMO = '/demos/prompt-to-product/';
const MAX_FIRST_LOAD = 90 * 1024;
const SIZES = [[320, 675], [390, 675], [348, 675], [278, 480], [768, 675], [1024, 675], [1440, 675]] as const;

const stage = (page: Page) => page.locator('[data-stage]');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const feature = (page: Page, name: string) => page.getByRole('group', { name: 'Feature' }).getByRole('button', { name }).click();
const version = (page: Page, name: string) => page.getByRole('group', { name: 'Version' }).getByRole('button', { name }).click();
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  return errors;
}

test('a changed column survives the switch, and the file holds what was chosen', async ({ page }) => {
  const errors = await open(page);
  const first = dialog(page, 'Generate Catalog Export');
  await first.getByRole('checkbox', { name: 'Brand', exact: true }).click();
  await expect(first.getByRole('button', { name: 'Preset: Custom' })).toBeVisible();

  await version(page, 'What shipped');
  const shipped = dialog(page, 'Generate Catalog Export');
  await expect(shipped.getByRole('button', { name: /Export Preset/ })).toHaveText('Custom');
  await expect(shipped.getByRole('checkbox', { name: 'Brand', exact: true })).not.toBeChecked();
  await expect(shipped.getByRole('checkbox', { name: 'TreezProductId' })).toBeDisabled();

  await shipped.getByRole('button', { name: 'Generate Export' }).click();
  await expect(dialog(page, 'Generating Export...')).toBeVisible();
  const ready = dialog(page, 'Export Ready!');
  await expect(ready).toBeVisible();
  const note = await page.locator('.p2p-note').innerText();
  await button(page, 'Make it fail').click();
  await dialog(page, 'Export Failed').getByRole('button', { name: 'Try Again' }).click();
  await expect(shipped.getByRole('button', { name: /Export Preset/ })).toHaveText('Custom');
  await expect(shipped.getByRole('checkbox', { name: 'Brand', exact: true })).not.toBeChecked();
  await shipped.getByRole('button', { name: 'Generate Export' }).click();
  await expect(ready).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), ready.getByRole('button', { name: 'Download' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^custom_active_wickerby_catalog_export_2027_01_15_14_\d\d\.csv$/);
  const lines = readFileSync(await file.path(), 'utf8').split('\r\n');
  expect(lines[0]).toContain('TreezProductId,Product Name,Product Category');
  expect(lines[0]).not.toContain('Brand');
  expect(note).toContain(`Your file has ${lines.length - 1} rows`);
  await expect(shipped).toBeHidden();
  expect(errors).toEqual([]);
});

test('the visitor\'s own price change shows up in the history log', async ({ page }) => {
  const errors = await open(page);
  await feature(page, 'History log');
  await expect(page.locator('.p2p-note')).toContainText('we should always say updated when there is a before and after');
  await expect(dialog(page, 'Catalog History Log')).toContainText('Price was updated from $30.00 to $20.00');

  await version(page, 'What shipped');
  const log = dialog(page, 'Catalog History Log');
  await expect(log).toContainText('Base Price was updated from $30 to $20');
  await log.getByRole('button', { name: 'Close' }).last().click();

  const drawer = dialog(page, 'Lemon Static');
  await expect(drawer.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await drawer.getByRole('tab', { name: 'Pricing' }).click();
  await drawer.getByLabel('Base Price').fill('35');
  await drawer.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(drawer.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await expect(page.getByText('Product saved')).toHaveCount(0);
  await drawer.getByRole('button', { name: 'View History Log' }).click();
  await expect(log.locator('.k-log > li').first()).toContainText(/02:\d\d PM You/);
  await expect(log.locator('.k-log > li').first()).toContainText('Base Price was updated from $20 to $35');
  expect(errors).toEqual([]);
});

test('the drawer asks before it drops a change', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  await version(page, 'What shipped');
  const drawer = dialog(page, 'Lemon Static');
  await drawer.getByLabel('Product Name').fill('Lemon Static Two');
  await dialog(page, 'Lemon Static Two').getByRole('button', { name: 'Close', exact: true }).click();
  await dialog(page, 'UNSAVED CHANGES').getByRole('button', { name: 'No', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, 'Lemon Static')).toBeVisible();
});

test('an impossible amount, count, or price says so and blocks the save', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  await version(page, 'What shipped');
  const drawer = dialog(page, 'Lemon Static');
  await drawer.getByRole('tab', { name: 'SKU', exact: true }).click();
  const [amount, count, price] = [drawer.getByLabel('Total Amount'), drawer.getByLabel('Unit Count'), drawer.getByLabel('Base Price')];
  const start = await Promise.all([amount, count, price].map((box) => box.inputValue()));
  const save = drawer.getByRole('button', { name: 'Save', exact: true });
  for (const [box, wrong, right, words] of [
    [amount, '-2', start[0]!, 'Use a number above 0'],
    [amount, '1,000', '1000', 'Use a number above 0, without commas'],
    [count, 'abc', start[1]!, 'Use a whole number above 0'],
    [count, '1,000', start[1]!, 'Use a whole number above 0, without commas'],
    [price, '9'.repeat(309), '21', 'Use a number'],
    [price, '12,5', '21', 'Use a number, without commas'],
  ] as const) {
    await box.fill(wrong);
    await expect(box).toHaveAccessibleDescription(words);
    await expect(save).toBeDisabled();
    await box.fill(right);
    await expect(box).toHaveAccessibleDescription('');
  }
  await expect(save).toBeEnabled();
});

test('both versions ask before a feature switch drops an edit', async ({ page }) => {
  await open(page);
  for (const [name, title, stay, discard, saveIt] of [['First version', 'Save Changes?', null, 'Discard & Close', 'Save & Close'], ['What shipped', 'UNSAVED CHANGES', 'Close', 'No', 'Yes']] as const) {
    await feature(page, 'Product drawer');
    await version(page, name);
    const box = page.getByRole('dialog').first().getByLabel('Product Name');
    await box.fill(`Fixture ${name}`);
    await feature(page, 'History log');
    const question = dialog(page, title);
    await expect(question).toBeFocused();
    if (stay) await question.getByRole('button', { name: stay }).click();
    else await page.keyboard.press('Escape');
    await expect(question).toBeHidden();
    await expect(page.getByRole('group', { name: 'Feature' }).getByRole('button', { name: 'History log' })).toBeFocused();
    await expect(box).toHaveValue(`Fixture ${name}`);

    await feature(page, 'History log');
    await question.getByRole('button', { name: saveIt, exact: true }).click();
    await expect(page.getByRole('group', { name: 'Feature' }).getByRole('button', { name: 'History log' })).toHaveAttribute('aria-pressed', 'true');
    await feature(page, 'Product drawer');
    await expect(box).toHaveValue(`Fixture ${name}`);
    await box.fill('Dropped');
    await feature(page, 'Export');
    await question.getByRole('button', { name: discard, exact: true }).click();
    await expect(dialog(page, 'Generate Catalog Export')).toBeVisible();
    await feature(page, 'Product drawer');
    await expect(box).toHaveValue(`Fixture ${name}`);
  }
});

test('typing while a description generates keeps the typing', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  await version(page, 'What shipped');
  const drawer = dialog(page, 'Lemon Static');
  const box = drawer.getByRole('textbox', { name: 'Description', exact: true });
  await drawer.getByRole('button', { name: 'Generate Description' }).click();
  await box.fill('Keep this copy');
  await expect(drawer.getByRole('button', { name: 'Generate Description' })).toBeEnabled();
  await page.waitForTimeout(1200);
  await expect(box).toHaveValue('Keep this copy');
  await drawer.getByRole('button', { name: 'Generate Description' }).click();
  await expect(box).toHaveValue(/^Lemon Static is a /);
});

test('scrolling moves the lit button, and a button slides to its section', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  for (const [name, role] of [['First version', 'button'], ['What shipped', 'tab']] as const) {
    await version(page, name);
    const drawer = dialog(page, 'Lemon Static');
    const lit = role === 'tab' ? 'aria-selected' : 'aria-pressed';
    await drawer.getByRole(role, { name: 'SKU', exact: true }).click();
    await expect(drawer.getByRole('heading', { name: /^SKU( Information)?$/, level: 3 })).toBeInViewport();
    await expect(drawer.getByRole(role, { name: 'SKU', exact: true })).toHaveAttribute(lit, 'true');
    await page.waitForTimeout(800);
    await drawer.getByRole('group', { name: 'Product details' }).evaluate((box) => box.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(drawer.getByRole(role, { name: /^Product/ })).toHaveAttribute(lit, 'true');
  }
});

test('the row of the open product stays lit beside the drawer', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'the drawer fills a phone');
  await open(page);
  await feature(page, 'Product drawer');
  await version(page, 'What shipped');
  await button(page, 'Harbor Fog').click();
  await expect(dialog(page, 'Harbor Fog')).toBeVisible();
  await expect(page.locator('tr.is-open')).toContainText('Harbor Fog');
  await expect(page.locator('tr.is-open td').first()).toHaveCSS('background-color', 'rgb(243, 250, 230)');
});

test('Add New Product works in two steps', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  await button(page, 'Cancel').click();
  await button(page, 'Add Product').click();
  const panel = dialog(page, 'Add New Product');
  await panel.getByLabel('Product Name').fill('Paper Moon');
  for (const [label, option] of [['Brand', 'Quillbright'], ['Product Category', 'Flower'], ['Subcategory', 'Pre-Pack']] as const) {
    await panel.getByRole('button', { name: `${label}: empty` }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  }
  await panel.getByRole('button', { name: 'Save & Next' }).click();
  await expect(panel.getByRole('heading', { name: 'SKU Information' })).toBeInViewport();
  await panel.getByLabel('Total Amount').fill('3.5');
  await panel.getByRole('button', { name: 'Save Product' }).click();
  await expect(button(page, 'Paper Moon')).toBeVisible();
});

test('the whole story works from the keyboard', async ({ page }) => {
  await open(page);
  await page.getByRole('group', { name: 'Version' }).getByRole('button', { name: 'What shipped' }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page, 'Generate Catalog Export').getByRole('button', { name: /Export Preset/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Version' }).getByRole('button', { name: 'What shipped' })).toBeFocused();

  await dialog(page, 'Generate Catalog Export').getByRole('button', { name: /Export Preset/ }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog(page, 'Generate Catalog Export').getByRole('button', { name: /Export Preset/ })).toHaveText('Pricing Export');

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await button(page, 'Export Catalog').focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page, 'Generate Catalog Export')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Export Catalog')).toBeFocused();
});

test('loading never takes the focus or moves the page', async ({ page }) => {
  await delayScripts(page);
  await page.goto(DEMO);
  await expect(dialog(page, 'Generate Catalog Export')).toBeVisible();
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  expect(await layoutShift(page)).toBe(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('nothing sticks out sideways at any width', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await open(page);
    for (const tab of ['Export', 'History log', 'Product drawer']) {
      await feature(page, tab);
      for (const side of ['First version', 'What shipped']) {
        await version(page, side);
        const sizes = await page.evaluate(() => {
          const root = document.documentElement;
          const box = document.querySelector('[data-stage]')!;
          const panel = document.querySelector('[role="dialog"]')!.getBoundingClientRect();
          return { page: root.scrollWidth - root.clientWidth, stage: box.scrollWidth - box.clientWidth, left: panel.left, right: root.clientWidth - panel.right };
        });
        expect(sizes.page, `${tab}, ${side}, ${width}: page`).toBeLessThanOrEqual(0);
        expect(sizes.stage, `${tab}, ${side}, ${width}: stage`).toBeLessThanOrEqual(0);
        expect(Math.min(sizes.left, sizes.right), `${tab}, ${side}, ${width}: window`).toBeGreaterThanOrEqual(-0.5);
      }
    }
  }
});

const WATCH_MS = 1500;

async function watchOverlays(page: Page, act: () => Promise<unknown>) {
  await page.evaluate(() => {
    const seen = { lowest: 1, moved: 0 };
    const sample = () => {
      for (const element of document.querySelectorAll('[data-stage] .pc-overlay, [data-stage] .pc-dim')) {
        const style = getComputedStyle(element);
        seen.lowest = Math.min(seen.lowest, Number(style.opacity));
        if (style.transform !== 'none') seen.moved += 1;
      }
      if (Object.is((window as unknown as { seen: unknown }).seen, seen)) requestAnimationFrame(sample);
    };
    Object.assign(window, { seen });
    requestAnimationFrame(sample);
  });
  await act();
  await page.waitForTimeout(WATCH_MS);
  return page.evaluate(() => {
    const { seen } = window as unknown as { seen: { lowest: number; moved: number } };
    Object.assign(window, { seen: undefined });
    return seen;
  });
}

test('a switch never makes the open window fade or slide in again, and opening one still does', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const presses: [string, () => Promise<unknown>][] = [
    ['What shipped, Export', () => version(page, 'What shipped')],
    ['History log, shipped', () => feature(page, 'History log')],
    ['First version, History log', () => version(page, 'First version')],
    ['Export, first', () => feature(page, 'Export')],
  ];
  for (const [name, press] of presses) {
    expect(await watchOverlays(page, press), name).toEqual({ lowest: 1, moved: 0 });
  }
  await button(page, 'Cancel').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const opened = await watchOverlays(page, () => button(page, 'Export Catalog').click());
  expect(opened.lowest).toBeLessThan(0.5);
});

test('with reduced motion the switch changes at once, and nothing slides', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await version(page, 'What shipped');
  await feature(page, 'Product drawer');
  const moving = await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length);
  expect(moving).toBe(0);
});

test('the marker shows only words that both versions have', async ({ page }) => {
  await open(page);
  const words = () => stage(page).locator('.is-same').allTextContents();
  const first = new Set(await words());
  await button(page, 'Mark what stayed').click();
  await version(page, 'What shipped');
  await expect(dialog(page, 'Generate Catalog Export').getByRole('button', { name: /Export Preset/ })).toBeVisible();
  const shipped = await words();
  expect(shipped.length).toBeGreaterThan(43);
  expect(shipped.filter((word) => !first.has(word))).toEqual([]);
  await expect(stage(page).locator('.is-same').first()).toHaveCSS('background-color', 'rgb(255, 227, 122)');
});

const SEEN_IN_LOG = /^(Catalog History Log| was updated from | to | was set to |Images added|Product updated|.+ SKU updated)$/;

test('the log marks only words that the live log was seen with', async ({ page }) => {
  await open(page);
  await feature(page, 'History log');
  await button(page, 'Mark what stayed').click();
  for (const [side, name] of [['First version', /first version/], ['What shipped', /what shipped/]] as const) {
    await version(page, side);
    await expect(stage(page)).toHaveAttribute('aria-label', name);
    const words = await dialog(page, 'Catalog History Log').locator('.is-same').allTextContents();
    expect(words.length, side).toBeGreaterThan(5);
    expect(words.filter((word) => !SEEN_IN_LOG.test(word)), side).toEqual([]);
  }
});

test('with the marker on, the log says that no yellow doesn\'t mean changed', async ({ page }) => {
  await open(page);
  const note = page.locator('.p2p-note');
  const legend = 'No yellow doesn\'t mean changed.';
  await feature(page, 'History log');
  await expect(note).not.toContainText(legend);
  await button(page, 'Mark what stayed').click();
  await expect(note).toContainText(legend);
  await version(page, 'What shipped');
  await expect(stage(page)).toHaveAttribute('aria-label', /what shipped/);
  await expect(note).toContainText(legend);
  await feature(page, 'Export');
  await expect(stage(page)).toHaveAttribute('aria-label', /^Export/);
  await expect(note).not.toContainText(legend);
});

test('the drawer\'s marker shows the same words in both versions', async ({ page }) => {
  await open(page);
  await feature(page, 'Product drawer');
  await button(page, 'Mark what stayed').click();
  const marked = () => page.evaluate(() => [...new Set([...(CSS.highlights.get('stayed') ?? [])].map((range) => (range as Range).toString().trim().replace(/\s?\*$/, '')))].sort());
  await expect.poll(async () => (await marked()).length).toBeGreaterThan(20);
  const first = await marked();
  await version(page, 'What shipped');
  await expect(dialog(page, 'Lemon Static').getByRole('tab', { name: 'SKU' })).toBeVisible();
  await expect.poll(marked).toEqual(first);
});

test('without a press on the marker, the words that stayed flash yellow after the switch', async ({ page }) => {
  await open(page);
  await version(page, 'What shipped');
  await page.waitForTimeout(600);
  const title = dialog(page, 'Generate Catalog Export').locator('.is-same').first();
  expect(await title.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(255, 227, 122)');
  await expect(title).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await version(page, 'First version');
  await feature(page, 'Product drawer');
  const marked = () => page.evaluate(() => CSS.highlights.get('stayed')?.size ?? 0);
  expect(await marked()).toBe(0);
  await version(page, 'What shipped');
  await expect.poll(marked, { timeout: 1500 }).toBeGreaterThan(20);
  await expect.poll(marked).toBe(0);
});

test('controls are big enough for a thumb', async ({ page }, { project }) => {
  test.skip(project.name !== 'phone', 'phone only');
  await open(page);
  for (const tab of ['Export', 'History log', 'Product drawer']) {
    await feature(page, tab);
    for (const side of ['First version', 'What shipped']) {
      await version(page, side);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.p2p button, .p2p label:has(input[type="checkbox"]), .p2p input[type="text"], .p2p select')]
          .filter((element) => !element.closest('[inert], thead') && element.checkVisibility())
          .filter((element) => {
            const box = element.getBoundingClientRect();
            const [inner] = [getComputedStyle(element, '::after')];
            const grown = inner.content !== 'none' && inner.position === 'absolute' ? Math.max(0, -parseFloat(inner.top)) * 2 || parseFloat(inner.height) - box.height : 0;
            return Math.round(box.height + Math.max(0, grown)) < 43 && !element.closest('.f-field');
          })
          .map((element) => `${element.className}: ${element.textContent!.slice(0, 20)}`),
      );
      expect(small, `${tab}, ${side}`).toEqual([]);
    }
  }
});

test('the first load stays light, and the rest comes when the page is idle', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop', 'the same files on every device');
  const early: Promise<number>[] = [];
  const late: string[] = [];
  let isReady = false;
  const weigh = async (response: Response) => {
    const body = await response.body();
    return response.url().endsWith('.woff2') ? body.length : gzipSync(body, { level: 9 }).length;
  };
  await page.addInitScript(() => {
    window.requestIdleCallback = (work) => {
      Object.assign(window, { goIdle: work });
      return 0;
    };
  });
  page.on('response', (response) => (isReady ? late.push(response.url()) : early.push(weigh(response))));
  await open(page);
  await page.waitForLoadState('networkidle');
  const total = (await Promise.all(early)).reduce((sum, size) => sum + size, 0);
  expect(total).toBeGreaterThan(20 * 1024);
  expect(total, `${Math.round(total / 1024)} KB`).toBeLessThanOrEqual(MAX_FIRST_LOAD);

  isReady = true;
  await page.evaluate(() => (window as unknown as { goIdle: () => void }).goIdle());
  await expect.poll(() => late.filter((url) => /later\.|roboto-(400|500|700)/.test(url)).length).toBeGreaterThanOrEqual(4);
});

test('a tab that can\'t load says so, and works on the next press', async ({ page }) => {
  const chunk = /\/later\.[\w-]+\.js/;
  await page.route(chunk, (route) => route.abort());
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  await feature(page, 'History log');
  await expect(page.locator('.p2p-note')).toContainText('didn\'t load');
  await expect(dialog(page, 'Generate Catalog Export')).toBeVisible();

  await page.unroute(chunk);
  await feature(page, 'History log');
  await expect(dialog(page, 'Catalog History Log')).toBeVisible();
  await expect(page.locator('.p2p-note')).not.toContainText('didn\'t load');
});

test('a failed drawer download leaves the shipped list available for retry', async ({ page }) => {
  const chunk = /\/later\.[\w-]+\.js/;
  await page.route(chunk, (route) => route.abort());
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  await version(page, 'What shipped');
  await dialog(page, 'Generate Catalog Export').getByRole('button', { name: 'Cancel' }).click();
  await button(page, 'Harbor Fog').click();
  await expect(page.locator('.p2p-note')).toContainText("didn't load");
  await expect(button(page, 'Harbor Fog')).toBeEnabled();
  await page.unroute(chunk);
  await button(page, 'Harbor Fog').click();
  await expect(dialog(page, 'Harbor Fog')).toBeVisible();
});

test('report the automatic downloads after hydration without touching the page', async ({ page }) => {
  await watchReady(page, 'astro-island:not([ssr])');
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('http')) requests.push(request);
  });
  const first = await firstLoad(page, DEMO);
  await expect.poll(() => requests.filter((request) => /later\.|roboto-(400|500|700)/.test(request.url())).length).toBeGreaterThanOrEqual(4);
  await page.waitForLoadState('networkidle');
  const sizes = await Promise.all(requests.map((request) => sentBytes(request, Infinity)));
  const total = sizes.reduce<number>((sum, bytes) => sum + (bytes ?? 0), 0);
  console.log(`prompt-to-product automatic transfer: ${first.bytes} B by hydration + ${total - first.bytes} B after = ${total} B`);
  expect(first.bytes).toBeLessThanOrEqual(MAX_FIRST_LOAD);
  expect(total).toBeGreaterThan(first.bytes);
});

test('the first versions\' green buttons, checks, focus lines, and labels are easy to see', async ({ page }) => {
  await open(page);
  const first = dialog(page, 'Generate Catalog Export');
  const generate = first.getByRole('button', { name: 'Generate Export' });
  expect(await contrastOf(generate), 'Generate Export').toBeGreaterThanOrEqual(AA_TEXT);
  await generate.hover();
  await expect(generate).toHaveCSS('opacity', '1');
  expect(await contrastOf(generate), 'Generate Export, hover').toBeGreaterThanOrEqual(AA_TEXT);
  await page.mouse.move(0, 0);
  const green = await first.getByRole('checkbox', { name: 'Brand', exact: true }).evaluate((box) => getComputedStyle(box).backgroundColor);
  expect(await generate.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(green);
  await page.keyboard.press('Tab');
  await generate.focus();
  expect(await generate.evaluate((element) => getComputedStyle(element).outlineColor)).toBe(green);
  await generate.click();
  await expect(first).toBeHidden();
  const file = page.getByRole('button', { name: /^Download / });
  await expect(file).toBeVisible();
  expect(await contrastOf(file), 'Download').toBeGreaterThanOrEqual(AA_TEXT);
  await file.hover();
  await expect(file).toHaveCSS('opacity', '1');
  expect(await contrastOf(file), 'Download, hover').toBeGreaterThanOrEqual(AA_TEXT);
  await button(page, 'Close').last().click();
  expect(await contrastOf(page.locator('.f-export .f-state').first()), 'export: state').toBeGreaterThanOrEqual(AA_TEXT);

  await feature(page, 'History log');
  await expect(dialog(page, 'Catalog History Log')).toBeVisible();
  expect(await contrastOf(page.locator('.f-log .f-state').first()), 'log: state').toBeGreaterThanOrEqual(AA_TEXT);
  await feature(page, 'Product drawer');
  const size = page.locator('.f-drawer__skus [aria-pressed="true"]');
  await size.scrollIntoViewIfNeeded();
  expect(await contrastOf(size), 'drawer: chosen size').toBeGreaterThanOrEqual(AA_TEXT);
  const off = page.locator('.f-drawer__off').getByRole('button', { name: 'Deactivate' });
  await off.hover();
  expect(await contrastOf(off), 'drawer: Deactivate, hover').toBeGreaterThanOrEqual(AA_TEXT);
});
