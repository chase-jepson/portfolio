import { gzipSync } from 'node:zlib';
import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/brand-cleanup/';
const PROJECT = '/work/brand-cleanup/';
const WEIGHT_MAX = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
const FRAMES = { phone: { width: 348, height: 675 }, laptop: { width: 942, height: 614 }, desktop: { width: 1038, height: 720 } };
type Device = keyof typeof FRAMES;
type Root = Page | FrameLocator;

const isPhone = () => test.info().project.name === 'phone';
const button = (root: Root, name: string | RegExp) => root.getByRole('button', { name, exact: typeof name === 'string' });

async function open(page: Page, size = FRAMES[test.info().project.name as Device]) {
  await page.setViewportSize(size);
  await page.goto(DEMO);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
}

async function choose(root: Root, brand: string, action: string) {
  await button(root, `More actions for ${brand}`).click();
  await root.getByRole('menuitem', { name: action }).click();
}

const results = (root: Root) => root.getByText(/^\d+ Results$/);

async function moveSlider(root: Root, steps: number) {
  for (let step = 0; step < steps; step += 1) await root.getByRole('slider').press('ArrowRight');
}

async function cleanAll(root: Root) {
  await button(root, 'Group lookalikes').click();
  await moveSlider(root, 3);
  await button(root, 'Pull out Quill & Brook 18').click();
  await button(root, 'Pull out Tidewink 15').click();
  await button(root, 'Place the last 7').click();
  await button(root, /^Reassign all \d+$/).click();
  await expect(root.getByRole('status').filter({ hasText: '30 records were 9 brands' })).toBeVisible({ timeout: 15_000 });
}

async function loadCalifornia(root: Root) {
  await root.getByRole('tab', { name: 'Curated' }).click();
  await button(root, 'Load Curated Brands').click();
  const confirm = button(root, 'Confirm');
  await expect(confirm).toBeDisabled();
  await button(root, /^States/).click();
  await root.getByRole('option', { name: 'California' }).click();
  await root.getByRole('option', { name: 'California' }).press('Escape');
  await confirm.click();
}

const box = (root: Root, check: string) => root.getByRole('checkbox', { name: `${check} verified: Tidewick` });

async function finishSheet(root: Root, onStep: (part: string) => Promise<void> = async () => {}) {
  await onStep('wrong site');
  await button(root, 'Find another site').click();
  await onStep('right site');
  for (const check of ['Name', 'Website', 'States', 'Description']) await box(root, check).check();
  await onStep('four checks');
  await button(root, 'Add the logo').click();
  await onStep('verified');
}

async function mergeWrong(root: Root) {
  await root.getByRole('searchbox', { name: 'Search brands' }).fill('tidewink');
  await choose(root, 'Tidewink', 'Reassign');
  await root.getByRole('combobox', { name: 'Reassign to' }).fill('tidewick');
  await root.getByRole('option', { name: 'Tidewick (40 products)' }).click();
  await button(root, 'Confirm').click();
  await expect(root.getByRole('status').filter({ hasText: 'Tidewink is gone, and its 15 products say Tidewick.' })).toBeVisible({ timeout: 10_000 });
}

test('a wrong merge is still named after the cleanup and after the load', async ({ page }) => {
  await open(page);
  await mergeWrong(page);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  await button(page, 'Pull out Quill & Brook 18').click();
  await button(page, /^Place the last/).click();
  await button(page, /^Reassign all/).click();
  const cost = page.getByRole('status').filter({ hasText: 'Tidewink is gone, and its 15 products say Tidewick.' });
  await expect(cost).toContainText('8 brands.', { timeout: 15_000 });
  await button(page, 'Go to Verify').click();
  await finishSheet(page);
  await button(page, 'Go to Load').click();
  await loadCalifornia(page);
  await expect(cost).toBeVisible();
});

test('a wrong website in the sheet reaches the store', async ({ page }) => {
  await open(page);
  await cleanAll(page);
  await button(page, 'Go to Verify').click();
  await button(page, 'That’s Tidewick').click();
  await expect(box(page, 'Website')).toBeChecked();
  for (const check of ['Name', 'States', 'Description']) await box(page, check).check();
  await button(page, 'Add the logo').click();
  await expect(page.getByRole('status').filter({ hasText: 'Green, and wrong.' })).toBeVisible();
  await button(page, 'Go to Load').click();
  await loadCalifornia(page);
  await expect(page.getByRole('status').filter({ hasText: 'Tidewick now links to another company' })).toBeVisible();
  await choose(page, 'Tidewick', 'Edit');
  await expect(page.getByRole('textbox', { name: 'Website' })).toHaveValue('tidewink.example');
});

test('step 3 opened first offers no tool of step 1 beside its hint', async ({ page }) => {
  await open(page);
  await button(page, '3Load').click();
  await expect(page.locator('.s-bar')).toContainText('Tidewick isn’t verified yet. Go back, or load it and see.');
  await expect(button(page, 'Load Curated Brands')).toBeVisible();
  await expect(button(page, 'Group lookalikes')).toHaveCount(0);
  await loadCalifornia(page);
  await expect(button(page, 'Group lookalikes')).toBeVisible();
});

test('keyboard: a closed lookalikes panel gives the focus back to its button', async ({ page }) => {
  test.skip(isPhone(), 'a phone has no keyboard');
  await open(page);
  const opener = button(page, 'Group lookalikes');
  const panel = page.getByRole('region', { name: 'Group lookalikes' });
  await opener.press('Enter');
  await expect(panel.getByRole('slider')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('slider')).toBeFocused();
  await panel.getByRole('button', { name: 'Close' }).press('Enter');
  await expect(opener).toBeFocused();
});

test('a step keeps the keyboard focus in the bar', async ({ page }) => {
  test.skip(isPhone(), 'a phone has no keyboard');
  await open(page);
  for (const step of ['2Verify', '3Load', '1Merge']) {
    await button(page, step).focus();
    await page.keyboard.press('Enter');
    await expect(button(page, step)).toHaveAttribute('aria-current', 'step');
    await expect(button(page, step)).toBeFocused();
  }
  await expect(page.getByText('LANTERNFIG', { exact: true })).toBeInViewport();
});

test('the sheet: a wrong tick is accepted, and the right site ends in a green row', async ({ page }) => {
  await open(page);
  await button(page, '2Verify').click();
  const row = page.getByRole('row').filter({ has: box(page, 'Name') });
  await expect(page.getByRole('heading', { name: 'Tidewink' })).toBeInViewport();
  await expect(box(page, 'Website')).toBeInViewport();
  await box(page, 'Website').check();
  await expect(page.getByRole('status').filter({ hasText: 'that site sells Tidewink gummies' })).toBeVisible();
  await button(page, 'Find another site').click();
  await expect(box(page, 'Website')).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Tidewick' })).toBeVisible();
  for (const check of ['Name', 'Website', 'States', 'Description']) await box(page, check).check();
  await expect(row).toHaveClass(/is-yellow/);
  await button(page, 'Add the logo').click();
  await expect(row).toHaveClass(/is-green/);
  await expect(page.getByRole('row', { name: 'Total Completed 10 100%' })).toBeAttached();
  await button(page, 'copperheron.example').click();
  await expect(page.getByRole('heading', { name: 'Copper Heron' })).toBeVisible();
  await button(page, 'Go to Load').click();
  await expect(button(page, 'Load Curated Brands')).toBeVisible();
  await button(page, '2Verify').click();
  await expect(row).toHaveClass(/is-green/);
  await button(page, 'Start over').click();
  await expect(results(page)).toHaveText('30 Results');
  await button(page, '2Verify').click();
  await expect(row).toHaveClass(/is-plain/);
});

test('the keyboard alone finishes the sheet, and the focus is never lost', async ({ page }) => {
  test.skip(isPhone(), 'a phone has no keyboard');
  await open(page);
  await button(page, '2Verify').click();
  await button(page, 'Find another site').focus();
  await page.keyboard.press('Enter');
  for (const check of ['Name', 'Website', 'States', 'Description']) {
    await expect(box(page, check)).toBeFocused();
    await page.keyboard.press('Space');
    if (check !== 'Description') await page.keyboard.press('Tab');
  }
  await button(page, 'Add the logo').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Go to Load')).toBeFocused();
});

test('merging the mixed piles anyway shows what it costs, and nothing runs', async ({ page }) => {
  await open(page);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  await button(page, 'Merge anyway').click();
  const seen = page.getByRole('list', { name: 'What a shopper sees' });
  await expect(seen.getByRole('listitem')).toHaveCount(2);
  await expect(seen).toContainText('Made by Tidewink. 15 of its products now say Tidewick.');
  await expect(page.getByRole('status').filter({ hasText: '33 products now carry the wrong name' })).toBeVisible();
  await button(page, 'Go back').click();
  await expect(page.locator('.f-pile--mixed')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(results(page)).toHaveText('30 Results');
});

test('after a load, my first rule stands beside the one that shipped', async ({ page }) => {
  await open(page);
  await cleanAll(page);
  await button(page, 'Brands').click();
  await loadCalifornia(page);
  await expect(page.getByText('7 brands synced.')).toBeVisible();
  await button(page, 'See my first rule').click();
  const panel = page.getByRole('region', { name: 'Whose words win?' });
  await expect(panel.getByText('Erased')).toHaveCount(2);
  await expect(page.getByText('7 brands synced.')).toHaveCount(0);
  await button(page, 'See what shipped').click();
  await expect(panel.getByText('Erased')).toHaveCount(0);
  await expect(panel.getByText('Kept')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(button(page, 'See my first rule')).toBeFocused();
});

test('checked rows get the real page’s bar', async ({ page }) => {
  test.skip(isPhone(), 'phones have cards');
  await open(page);
  await page.getByRole('checkbox', { name: 'Select LANTERNFIG', exact: true }).check();
  await expect(page.getByText('1 row selected')).toBeVisible();
  await button(page, 'Clear selection').click();
  await expect(results(page)).toHaveText('30 Results');
});

test('the main path: merge by hand, group the rest, load the shared list', async ({ page }) => {
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator('.demo-panel iframe');
  await expect(demo.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(results(demo)).toHaveText('30 Results');

  await choose(demo, 'LANTERNFIG', 'Reassign');
  const window = demo.getByRole('dialog', { name: 'Reassign Brand LANTERNFIG' });
  await expect(window).toContainText('148 products will be reassigned and the brand will be deleted.');
  await expect(window).toContainText('2 automated collections reference this brand and will be updated to the new brand.');
  await expect(button(demo, 'Confirm')).toBeDisabled();
  await demo.getByRole('combobox', { name: 'Reassign to' }).fill('lanternfig');
  await demo.getByRole('option', { name: 'Lanternfig (12 products)' }).click();
  await button(demo, 'Confirm').click();
  await button(demo, 'View Job').click();
  const job = demo.getByRole('row').filter({ hasText: /LANTERNFIG/ });
  await expect(job).toContainText('In Progress');
  await expect(job).toContainText('Completed');
  await expect(job).toContainText('100%');

  await button(demo, 'Brands').click();
  await expect(results(demo)).toHaveText('29 Results');
  await expect(demo.getByText('LANTERNFIG', { exact: true })).toHaveCount(0);

  await cleanAll(demo);
  await button(demo, 'Brands').click();
  await expect(results(demo)).toHaveText('9 Results');
  await button(demo, 'Go to Verify').click();
  await finishSheet(demo);
  await button(demo, 'Go to Load').click();
  await loadCalifornia(demo);
  await expect(demo.getByText('7 brands synced.')).toBeVisible();
  await expect(results(demo)).toHaveText('10 Results');
  await expect(demo.locator('.b-list svg[data-logo]:visible')).toHaveCount(9);
  await expect(demo.locator('[data-logo="moss-otter-store"]:visible'), 'the store’s own logo stays').toHaveCount(1);
  await choose(demo, 'Quillbrook', 'Edit');
  await expect(demo.getByRole('textbox', { name: 'Description' })).toHaveValue('Our best-selling pre-roll brand. Ask about the seasonal box.');
});

test('the first screen shows the spellings of one brand', async ({ page }) => {
  await open(page);
  const names = ['Lantern Fig', 'Lanternfgi', 'Lanternfig', 'LANTERNFIG', ...(test.info().project.name === 'desktop' ? ['Lanternfig Extracts', 'Lantrenfig'] : [])];
  for (const name of names) await expect(page.getByText(name, { exact: true }), name).toBeInViewport({ ratio: 0.9 });
});

test('the slider joins two pairs of different companies, and only the right names fix it', async ({ page }) => {
  await open(page);
  await button(page, 'Group lookalikes').click();
  const panel = page.getByRole('region', { name: 'Group lookalikes' });
  await expect(panel).toContainText('Added for this site');
  await expect(page.getByRole('slider')).toBeFocused();
  const count = panel.locator('.f-count b');
  for (const left of [26, 20, 14]) {
    await moveSlider(page, 1);
    await expect(count).toHaveText(String(left));
  }
  await expect(panel).toContainText('That was quick.');
  await expect(panel).toContainText('2 piles mix different companies');
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(2);
  await button(page, 'Pull out Quilbrook 7').click();
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(2);
  await button(page, 'Put back Quilbrook 7').click();
  await button(page, 'Pull out Quill & Brook 18').click();
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(1);
  await button(page, 'Pull out Tidewink 15').click();
  await expect(count).toHaveText('16');
  await button(page, 'Place the last 7').click();
  await expect(count).toHaveText('9');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('merging anyway counts every product under a wrong name, whichever record was pulled out', async ({ page }) => {
  await open(page);
  await button(page, 'Group lookalikes').click();
  const panel = page.getByRole('region', { name: 'Group lookalikes' });
  for (let step = 0; step < 3; step += 1) await moveSlider(page, 1);
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(2);
  await button(page, 'Pull out Quillbrook 63').click();
  await button(page, 'Pull out Tidewick 40').click();
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(2);
  await button(page, 'Merge anyway').click();
  await expect(panel.getByRole('status')).toHaveText('34 products now carry the wrong name, and Reassign has no undo.');
  await expect(panel.locator('.f-costs li')).toHaveCount(2);
  await expect(panel.locator('.f-costs')).toContainText('Made by Quillbrook. 29 of its products now say Quill & Brook.');
});

test('the keyboard alone merges a brand', async ({ page }) => {
  test.skip(isPhone(), 'a phone has no keyboard');
  await open(page);
  const menu = button(page, 'More actions for LANTERNFIG');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const field = page.getByRole('combobox', { name: 'Reassign to' });
  for (let tab = 0; tab < 3 && !(await field.evaluate((element) => element === document.activeElement)); tab += 1) await page.keyboard.press('Tab');
  await expect(field).toBeFocused();
  await page.keyboard.type('lanternfig');
  await expect(page.getByRole('option')).toHaveText(['Lanternfig(12 products)', 'Lanternfig Extracts(44 products)', 'Moss Otter x Lanternfig(4 products)']);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('Lanternfig');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Confirm')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Reassignment started.')).toBeVisible();
  await expect(menu).toBeFocused();
});

test('Tab goes around inside the lookalike panel, never into the app behind it', async ({ page }) => {
  test.skip(isPhone(), 'a phone has no keyboard');
  await open(page);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  const panel = page.getByRole('region', { name: 'Group lookalikes' });
  await expect(panel.locator('.f-pile--mixed')).toHaveCount(2);
  const stops = await panel.locator('button, input, [tabindex="0"]').count();
  const isInside = () => panel.evaluate((box) => box.contains(document.activeElement));
  await panel.getByRole('button', { name: 'Close' }).focus();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let press = 0; press <= stops; press += 1) {
      await page.keyboard.press(key);
      expect(await isInside(), `${key} ${press + 1}`).toBe(true);
    }
  }
});

test('the page’s own styles come after every kit style, so they win each tie', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'does not depend on width');
  await open(page);
  await choose(page, 'LANTERNFIG', 'Reassign');
  await expect(page.getByRole('dialog')).toBeVisible();
  const order = await page.evaluate(() => {
    const nodes = [...document.styleSheets].map(({ ownerNode }) => ownerNode as Element);
    const own = nodes.findIndex((node) => node.tagName === 'STYLE' && node.textContent!.startsWith('.b-stage'));
    const kitAfter = nodes.slice(own + 1).filter((node) => !('parts' in (node as HTMLElement).dataset) && (node.tagName === 'LINK' || /\.k-[a-z]/.test(node.textContent!)));
    return { isFound: own >= 0, kitAfter: kitAfter.map((node) => node.getAttribute('href') ?? node.textContent!.slice(0, 40)) };
  });
  expect(order).toEqual({ isFound: true, kitAfter: [] });
});

test('the menu, the panel, and the other windows', async ({ page }) => {
  await open(page);
  await page.getByRole('searchbox', { name: 'Search brands' }).fill('wick');
  await expect(results(page)).toHaveText('2 Results');
  await button(page, 'More actions for Tide Wick').click();
  await expect(page.getByRole('menuitem')).toHaveText(['Edit', 'Deactivate', 'Delete']);
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('dialog', { name: 'Delete 1 brand?' })).toContainText('Will be deleted (1)');
  await button(page, 'Delete 1 brand').click();
  await expect(page.getByText('Brand deleted.')).toBeVisible();
  await expect(results(page)).toHaveText('1 Results');

  await choose(page, 'Tidewick', 'Deactivate');
  await expect(page.getByRole('columnheader', { name: 'Assigned products' })).toBeVisible();
  await button(page, 'Deactivate brands').click();
  await expect(page.getByText('No brands found')).toBeVisible();
  await button(page, 'Remove filter: Active').click();
  await expect(results(page)).toHaveText('1 Results');

  await choose(page, 'Tidewick', 'Activate');
  await expect(page.getByRole('dialog', { name: 'Activate 1 brand?' })).toContainText('These brands will be available');
  await button(page, 'Activate brands').click();
  await expect(page.getByText('Brand activated.')).toBeVisible();

  await button(page, 'Add Brand').click();
  await expect(page.getByText('Supported formats .jpeg .jpg .png. Max file size 10 MB.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Brand *' }).fill('moss OTTER');
  await expect(page.getByText('A brand with this name already exists')).toBeVisible();
  await page.getByRole('textbox', { name: 'Brand *' }).fill('Copper Finchley');
  await page.getByRole('textbox', { name: 'Website' }).fill('nowhere');
  await expect(page.getByText('Enter a valid website URL')).toBeVisible();
  await expect(button(page, 'Save')).toBeDisabled();
  await page.getByRole('textbox', { name: 'Website' }).fill('');
  await button(page, 'Cancel').click();
  await expect(page.getByRole('dialog', { name: 'UNSAVED CHANGES' })).toContainText('Would you like to save the changes you made?');
  await button(page, 'Yes').click();
  await expect(page.getByText('Brand saved.')).toBeVisible();
  await button(page, 'Start over').click();
  await expect(results(page)).toHaveText('30 Results');
  await expect(page.getByText('LANTERNFIG', { exact: true })).toBeInViewport();
});

test('a part that loads later says so when it fails, and the next press tries again', async ({ page }) => {
  await open(page);
  await page.route('**/parts*.js', (route) => route.abort());
  await button(page, 'Group lookalikes').click();
  await expect(page.getByRole('status').filter({ hasText: 'That part didn’t load. Press it again.' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Group lookalikes' })).toHaveCount(0);
  await page.unroute('**/parts*.js');
  await button(page, 'Group lookalikes').click();
  await expect(page.getByRole('slider')).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'That part didn’t load.' })).toHaveCount(0);
});

const WIDTHS = [
  [278, 480], [318, 640], [348, 675], [430, 700], [640, 700], [686, 700], [768, 700], [942, 614], [1038, 720], [1440, 811],
] as const;

async function findOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const boxes = [document.documentElement, ...document.querySelectorAll('.k-app__main, .f-panel, .f-piles, .f-costs, .f-rule, .s-bar, .s-parts, .s-hint, .v-page, .v-browser, .v-browser .s-btn, .v1-body')];
    const wide = boxes
      .filter((box) => box.checkVisibility() && box.scrollWidth > box.clientWidth + 1)
      .map((box) => `${box.className || box.tagName}: ${box.scrollWidth} > ${box.clientWidth}`);
    const hint = [...document.querySelectorAll('.s-hint')].find((each) => each.checkVisibility())!;
    const [text, bar, parts] = [hint.firstElementChild!, hint.parentElement!, hint.previousElementSibling!].map((each) => each.getBoundingClientRect());
    const top = parts!.right > text!.left + 1 ? parts!.bottom : bar!.top;
    const isInside = text!.top >= top - 1 && text!.bottom <= bar!.bottom + 1;
    return isInside ? wide : [...wide, `the hint is cut: ${text!.height}px`];
  });
}

test('nothing scrolls sideways at any width, in any part', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  test.setTimeout(120_000);
  for (const [width, height] of WIDTHS) {
    await open(page, { width, height });
    const check = async (part: string) => expect.soft(await findOverflow(page), `${part} at ${width}px`).toEqual([]);
    await check('brands');
    await button(page, 'Group lookalikes').click();
    await moveSlider(page, 3);
    await expect(page.locator('.f-pile--mixed')).toHaveCount(2);
    await check('lookalikes');
    await button(page, 'Merge anyway').click();
    await check('wrong merge');
    await button(page, 'Close').click();
    await page.getByRole('tab', { name: 'Curated' }).click();
    await check('curated');
    await button(page, 'Reassignment Jobs').click();
    await check('jobs');
    const done = page.getByRole('row').filter({ hasText: 'Nine Ketles' });
    if (width <= FRAMES.desktop.width) await expect.soft(done.getByText('Completed'), `status at ${width}px`).toBeInViewport({ ratio: 0.99 });
    await button(page, '2Verify').click();
    await expect(page.locator('.v-browser')).toBeVisible();
    await check('verify');
  }
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PROJECT);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `project page at ${width}px`).toBeLessThanOrEqual(width);
  }
});

test('the hints of the later steps fit the smallest frames too', async ({ page }) => {
  test.skip(!isPhone(), 'sets its own widths');
  for (const size of [{ width: 278, height: 480 }, FRAMES.phone]) {
    await open(page, size);
    const check = async (part: string) => expect.soft(await findOverflow(page), `${part} at ${size.width}px`).toEqual([]);
    await mergeWrong(page);
    await check('wrong merge by hand');
    await button(page, 'Group lookalikes').click();
    await moveSlider(page, 3);
    await button(page, 'Pull out Quill & Brook 18').click();
    await button(page, /^Place the last/).click();
    await button(page, /^Reassign all/).click();
    await expect(page.getByRole('status').filter({ hasText: '8 brands.' })).toBeVisible({ timeout: 15_000 });
    await check('clean');
    await button(page, 'Go to Verify').click();
    await check('sheet');
    await button(page, 'That’s Tidewick').click();
    await check('wrong tick');
    await button(page, '3Load').click();
    await check('curated');
    await loadCalifornia(page);
    await check('loaded');
    await button(page, 'See my first rule').click();
    await check('first rule');
    await button(page, 'Close').click();
    await button(page, 'Reassignment Jobs').click();
    await button(page, /first version$/i).click();
    await check('first version');
    await button(page, '2Verify').click();
    await finishSheet(page, check);
  }
});

test('on a 320 px phone, LANTERNFIG and both red piles are in view without a scroll', async ({ page }) => {
  test.skip(!isPhone(), 'a phone frame');
  await open(page, { width: 278, height: 512 });
  await expect(button(page, 'More actions for LANTERNFIG')).toBeInViewport();
  await expect(page.getByText('LANTERNFIG', { exact: true })).toBeInViewport({ ratio: 0.9 });
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  const mixed = page.locator('.f-pile--mixed');
  await expect(mixed).toHaveCount(2);
  for (const name of ['Quill & Brook 18', 'Tidewink 15']) await expect(button(page, `Pull out ${name}`), name).toBeInViewport({ ratio: 0.9 });
});

test('my first version shows the same jobs', async ({ page }) => {
  await open(page);
  await cleanAll(page);
  await button(page, 'Brands').click();
  await loadCalifornia(page);
  await button(page, 'Reassignment Jobs').click();
  await button(page, /first version$/i).click();
  await expect(page.getByRole('heading', { name: 'Job Status' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: /LANTERNFIG/ })).toContainText('Completed');
  await button(page, /released page$/i).click();
  await expect(page.getByText(/^23 Jobs$/)).toBeVisible();
});

test('reduced motion: the piles jump, and nothing moves by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  const moving = () => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length);
  expect(await moving()).toBe(0);
  await expect(page.locator('.f-count b')).toHaveText('14');
});

test('with motion, the names slide to their piles', async ({ page }) => {
  await open(page);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 1);
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(5);
});

test('on a phone, the controls are large enough to tap', async ({ page }) => {
  test.skip(!isPhone(), 'phones only');
  await open(page);
  const small = async () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, input:not([type=checkbox], [type=file]), select')]
        .filter((element) => element.checkVisibility() && !element.closest('thead, .k-search') && !element.classList.contains('k-icon-btn') && !element.classList.contains('k-tab'))
        .map((element) => ({ name: element.textContent || element.getAttribute('aria-label'), height: element.getBoundingClientRect().height }))
        .filter(({ height }) => height < 40),
    );
  expect(await small(), 'brands').toEqual([]);
  await button(page, 'Group lookalikes').click();
  await moveSlider(page, 3);
  await expect(page.locator('.f-pile--mixed')).toHaveCount(2);
  expect(await small(), 'lookalikes').toEqual([]);
});

test('loading never shifts the layout, in the frame or on the project page', async ({ page }) => {
  await delayScripts(page);
  await page.setViewportSize(FRAMES[test.info().project.name as Device]);
  await page.goto(DEMO);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  expect(await layoutShift(page)).toBe(0);
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('.demo-panel iframe').locator('html')).toHaveAttribute('data-ready', 'true');
  expect(await layoutShift(page)).toBe(0);
});

test.describe('weight and speed', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'neither depends on width'));

  test('the first load fits the budget, and the later parts wait', async ({ page }) => {
    const responses: { path: string; body: Promise<Buffer> }[] = [];
    page.on('response', (response) => responses.push({ path: new URL(response.url()).pathname, body: response.body() }));
    await open(page);
    await page.waitForLoadState('networkidle');
    const parts = await Promise.all(responses.map(async ({ path, body }) => ({ path, bytes: path.endsWith('.woff2') ? (await body).length : gzipSync(await body).length })));
    const list = parts.map(({ path, bytes }) => `${bytes} ${path}`).join('\n');
    const total = parts.reduce((sum, { bytes }) => sum + bytes, 0);
    test.info().annotations.push({ type: 'weight', description: `${total} bytes\n${list}` });
    expect(list).not.toMatch(/parts[^\n]*\.js/);
    expect(total, list).toBeLessThanOrEqual(WEIGHT_MAX);
    expect(parts.length).toBeGreaterThan(3);
  });

  test('ready in under 1 s on fast 4G', async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.documentElement.dataset.ready) (window as unknown as { readyAt?: number }).readyAt ??= performance.now();
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', FAST_4G);
    const readyAt = () => page.evaluate(() => (window as unknown as { readyAt?: number }).readyAt);
    const times: number[] = [];
    for (let run = 0; run < 3; run += 1) {
      await page.goto('about:blank');
      await page.goto(DEMO, { waitUntil: 'commit' });
      await expect.poll(readyAt).toBeGreaterThan(0);
      times.push(Math.round((await readyAt())!));
    }
    expect(times.toSorted((a, b) => a - b)[1], `ready after ${times.join(', ')} ms`).toBeLessThan(READY_MAX_MS);
  });
});

test('no errors in the console on the whole path', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
  await open(page);
  await cleanAll(page);
  await button(page, 'Brands').click();
  await loadCalifornia(page);
  await expect(page.getByText('7 brands synced.')).toBeVisible();
  expect(problems).toEqual([]);
});
