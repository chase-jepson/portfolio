import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page, type Response } from '@playwright/test';
import { DEMO, PROJECT, button, guide, addTerm, fixCells, openDemo, ready, storeCard, tiles, toErrors, toImport, toReady } from './helpers/distributor';
import { delayScripts, layoutShift } from './layout-shift';

const WIDTHS = [278, 320, 348, 390, 768, 1024, 1440];
const only = (name: string) => test.skip(test.info().project.name !== name, `one size is enough: ${name}`);
const FRAME = '.demo-panel iframe:visible';

test('a visitor goes from one file to four finished stores', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator(FRAME);
  await ready(demo);

  await fixCells(demo);
  await addTerm(demo);
  const rows = demo.getByRole('table', { name: 'Store readiness summary' }).locator('> tbody > tr');
  const counts = await rows.evaluateAll((all) => all.map((row) => [...row.querySelectorAll('.is-count')].map((cell) => Number(cell.textContent))));
  expect(counts).toEqual([[5, 2, 18, 0, 0], [14, 7, 4, 1, 0], [25, 0, 0, 1, 0], [19, 3, 3, 3, 0]]);
  await expect(guide(demo)).toContainText('Same file, different plans: Harborview leaves 18 suppliers unchanged, and Juniper Street creates 25.');

  await button(demo, 'Close').click();
  await button(demo, 'Next').click();
  await expect(demo.getByText('Distributors: 63 create · 12 update · 25 unchanged')).toBeVisible();
  await expect(guide(demo)).toContainText('None of the 5 warnings stops the import. An expired license goes in inactive. Store Details explains each one.');
  const start = Date.now();
  await button(demo, 'Confirm Import').click();
  await expect(demo.getByRole('heading', { name: 'Complete' })).toBeVisible({ timeout: 45_000 });
  expect((Date.now() - start) / 1000).toBeGreaterThan(17);
  await expect(demo.locator('.dm-pill')).toHaveText(['Complete', 'Complete', 'Complete', 'Complete']);
  expect(errors).toEqual([]);
});

test('showing and fixing cells never moves the page around the demo', async ({ page }) => {
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator(FRAME);
  await ready(demo);
  await toErrors(demo);
  const scrolls = await page.evaluateHandle(() => {
    const seen: number[] = [];
    addEventListener('scroll', () => seen.push(scrollY));
    return seen;
  });
  await button(demo, 'Find an error').press('Enter');
  await expect(demo.getByRole('combobox', { name: 'Default Payment Term, row 7' })).toBeFocused();
  await button(demo, 'Fix them for me').evaluate((element: HTMLElement) => element.click());
  await expect(tiles(demo)).toHaveText(['23', '2', '3', '3'], { timeout: 15_000 });
  await expect(button(demo, 'Store Details')).toBeInViewport();
  expect(await scrolls.jsonValue()).toEqual([]);
});

const LAPTOPS = [[1024, 768], [1280, 720], [1440, 900]] as const;

async function errorsOnProjectPage(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator(FRAME);
  await ready(demo);
  await toErrors(demo);
  return demo;
}

test('on a laptop, Errors fits above the footer: the grid, its first row, and the pager', async ({ page }) => {
  only('desktop');
  for (const [width, height] of LAPTOPS) {
    const demo = await errorsOnProjectPage(page, width, height);
    const foot = (await demo.locator('.wz-foot').boundingBox())!;
    const grid = (await demo.locator('.dm-grid').boundingBox())!;
    const pager = (await demo.locator('.dm-pager').boundingBox())!;
    expect.soft(grid.y + grid.height, `grid at ${width} by ${height}`).toBeLessThanOrEqual(foot.y);
    expect.soft(pager.y + pager.height, `pager at ${width} by ${height}`).toBeLessThanOrEqual(foot.y);
    const room = await demo.locator('.dm-grid').evaluate((element) => {
      const row = element.querySelector('tbody tr')!.getBoundingClientRect();
      return element.getBoundingClientRect().top + element.clientTop + element.clientHeight - row.bottom;
    });
    expect.soft(room, `first row at ${width} by ${height}`).toBeGreaterThanOrEqual(0);
  }
});

test('on a laptop, the line says where the red cells are, and Find an error brings one into view', async ({ page }) => {
  only('desktop');
  for (const [width, height] of LAPTOPS.slice(0, 2)) {
    const demo = await errorsOnProjectPage(page, width, height);
    await expect(guide(demo)).toContainText("Fix the red cells, or let me do it. They’re to the right: scroll the grid, or press Find an error.");
    const redInView = () => demo.locator('.dm-grid').evaluate((element) => {
      const box = element.getBoundingClientRect();
      const top = element.querySelector('thead')!.getBoundingClientRect().bottom;
      return [...element.querySelectorAll('td.is-error')].some((cell) => {
        const { left, right, top: cellTop, bottom } = cell.getBoundingClientRect();
        return left >= box.left && right <= box.left + element.clientWidth && cellTop >= top && bottom <= box.top + element.clientHeight;
      });
    });
    expect(await redInView(), `at ${width} by ${height}`).toBe(false);
    await button(demo, 'Find an error').click();
    await expect.poll(redInView, { message: `at ${width} by ${height}` }).toBe(true);
  }
});

test('the focus never falls out of the demo, after a guide button or a new step', async ({ page }) => {
  await openDemo(page);
  await button(page, 'Set it up for me').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.wz-body')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, /Valid$/)).toBeFocused();
  await button(page, /Errors$/).click();
  await button(page, 'Fix them for me').click();
  await expect(tiles(page)).toHaveText(['23', '2', '3', '3'], { timeout: 15_000 });
  await expect(button(page, 'Store Details')).toBeFocused();
});

test('on a small phone, a swipe on a sheet moves the page once the sheet is at its end', async ({ page }) => {
  only('phone');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(PROJECT);
  const panel = page.locator('.demo-panel iframe:visible');
  await panel.scrollIntoViewIfNeeded();
  const demo = page.frameLocator(FRAME);
  await ready(demo);
  await button(demo, 'Set it up for me').click();
  await expect(demo.getByText('Loaded sample-distributors.csv')).toBeVisible();
  await button(demo, 'Next').click();
  await page.evaluate((top) => scrollTo(0, top), await panel.evaluate((element) => element.getBoundingClientRect().top + scrollY - 200));
  await button(demo, 'Store Details').click();
  await expect(demo.getByRole('heading', { name: 'Problems' })).toBeVisible();
  const sheet = (await demo.getByRole('dialog', { name: 'Store Details' }).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const swipe = (distance: number) => cdp.send('Input.synthesizeScrollGesture', { x: sheet.x + sheet.width / 2, y: sheet.y + 80, yDistance: -distance, gestureSourceType: 'touch', speed: 4000 });
  await swipe(6000);
  const before = await page.evaluate(() => scrollY);
  await swipe(150);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 50);
});

test('a reload in the middle goes on where it stopped', async ({ page }) => {
  await openDemo(page);
  await toImport(page);
  await expect(storeCard(page, 'Old Mill')).toContainText(/Distributor ([5-9]|1\d)\/25/, { timeout: 15_000 });
  const count = async () => Number(/Distributor (\d+)/.exec(await storeCard(page, 'Old Mill').innerText())![1]);
  const before = await count();
  await page.reload();
  await expect(storeCard(page, 'Harborview')).toContainText('Complete');
  await expect(storeCard(page, 'Old Mill')).toContainText('Importing');
  expect(await count()).toBeGreaterThanOrEqual(before);
  await expect(guide(page)).toContainText('It’s back where it stopped');
});

test('somebody edits a store: it stops, and a new approval finishes it', async ({ page }) => {
  test.setTimeout(90_000);
  await openDemo(page);
  await toImport(page);
  await button(page, /^Edit a supplier in/).click();
  await expect(guide(page)).toContainText('Somebody just changed a phone number');
  await expect(page.getByRole('heading', { name: 'Completed with Failures' })).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.dm-run', { hasText: 'Failed' })).toContainText('Returned state did not match the approved plan for Quillfeather Supply Co.');
  await expect(page.locator('.dm-pill', { hasText: 'Complete' })).toHaveCount(3);

  await button(page, 'Review Stale Stores').click();
  await expect(page.getByText('Expected: 5550101')).toBeVisible();
  await expect(page.getByText('Actual: 5550177')).toBeVisible();
  await button(page, 'Back to Import').click();
  await button(page, 'Review Stale Stores').click();
  await expect(guide(page)).toContainText('The file would undo their edit');
  if (test.info().project.name !== 'phone') {
    await page.getByRole('textbox', { name: 'Distributor Name, row 2', exact: true }).fill('quillfeather supply co.');
    await expect(guide(page)).toContainText('The file would undo their edit');
  }
  await button(page, 'Find the cell').click();
  const phone = page.getByRole('textbox', { name: 'Distributor Phone Number, row 2', exact: true });
  await expect(phone).toBeFocused();
  await expect(phone).toBeInViewport({ ratio: 1 });
  await phone.fill('');
  await expect(guide(page)).toContainText('This plan leaves their edit alone.');
  await button(page, 'Next').click();
  await expect(page.getByText(/^1 store: /)).toBeVisible();
  await button(page, 'Confirm Import').click();
  await expect(page.locator('.dm-pill', { hasText: 'Complete' })).toHaveCount(4, { timeout: 30_000 });
});

test('after a reload, the edit is offered in a store that does not have it yet', async ({ page }) => {
  await openDemo(page);
  await toImport(page);
  await button(page, 'Edit a supplier in Old Mill').click();
  await expect(guide(page)).toContainText('Somebody just changed a phone number in Old Mill');
  await page.reload();
  expect(await button(page, /^Edit a supplier in/).textContent()).toBe('Edit a supplier in Northgate');
  await expect(storeCard(page, 'Old Mill')).toContainText('Queued');
});

test('the question about leaving goes away when the import ends', async ({ page }) => {
  test.setTimeout(90_000);
  await openDemo(page);
  await toImport(page);
  await button(page, 'Exit').click();
  await expect(page.getByRole('dialog')).toContainText('Import in progress');
  await expect(page.locator('.dm-pill', { hasText: 'Complete' })).toHaveCount(4, { timeout: 45_000 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(guide(page)).toContainText('Done. Every record was read back');
  await expect(button(page, 'Resume Import')).toHaveCount(0);
  await expect(page.locator('body')).not.toBeFocused();
});

test('leaving asks first, and an import that was left can be resumed', async ({ page }) => {
  await openDemo(page);
  await toImport(page);
  await button(page, 'Exit').click();
  await expect(button(page, 'Stay')).toBeFocused();
  await expect(page.getByRole('dialog')).toContainText('Leaving pauses this demo. Your rows stay in this browser tab. Nothing is sent.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await button(page, 'Exit').click();
  await button(page, 'Leave anyway').click();
  await expect(page.getByText('This import was interrupted before it finished.')).toBeVisible();
  const card = storeCard(page, 'Harborview');
  const stopped = await card.innerText();
  await page.waitForTimeout(600);
  expect(await card.innerText()).toBe(stopped);
  await button(page, 'Resume Import').click();
  await expect(storeCard(page, 'Old Mill')).toContainText('Importing', { timeout: 15_000 });
});

test('the keyboard alone can fix a cell', async ({ page }) => {
  await openDemo(page);
  await button(page, 'Set it up for me').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Loaded sample-distributors.csv')).toBeVisible();
  await button(page, 'Next').focus();
  await page.keyboard.press('Enter');
  await button(page, /Errors$/).focus();
  await page.keyboard.press('Enter');
  await button(page, 'Find an error').focus();
  await page.keyboard.press('Enter');
  const term = page.getByRole('combobox', { name: 'Default Payment Term, row 7' });
  await expect(term).toBeFocused();
  await expect(term).toBeInViewport();
  await expect(term).toHaveAccessibleDescription(/Not a payment term in wf-northgate\. Accepted example: Net 60/);

  const email = page.getByRole('textbox', { name: 'Distributor Email, row 14' });
  await email.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('orders@ospreylantern.example.com');
  await expect(tiles(page)).toHaveText(['19', '6', '4', '0']);
  await expect(email).toBeFocused();
  await button(page, 'Store Details').focus();
  await expect(email).toHaveCount(0);
});

test('a typed date gets its right form when the visitor leaves the cell', async ({ page }) => {
  await openDemo(page);
  await toErrors(page);
  const date = page.getByRole('textbox', { name: 'License 1 Expiration, row 10' });
  await date.fill('3/5/28');
  await date.press('Enter');
  await expect(date).toHaveValue('3/5/28');
  await expect(date).toHaveAccessibleDescription(/Ambiguous date "3\/5\/28"/);
  await date.fill('3/31/28');
  await date.press('Enter');
  await expect(date).toHaveValue('2028-03-31');
});

test('while the cells are repaired, Next says so, and Store Details does not wait for the rest', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDemo(page);
  await toErrors(page);
  await button(page, 'Fix them for me').click();
  await button(page, 'Next').focus();
  await expect(page.getByRole('tooltip')).toHaveText('Fixing the red cells…');
  await button(page, 'Store Details').click();
  await expect(tiles(page)).toHaveText(['23', '2', '3', '3'], { timeout: 500 });
  await button(page, 'Add to Wrenfold - Northgate').first().click();
  await button(page, 'Add Payment Term').click();
  await expect(page.getByText('4 of 4 selected stores ready')).toBeVisible();
  await button(page, 'Close').click();
  await button(page, 'Next').click({ timeout: 1000 });
  await expect(button(page, 'Confirm Import')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a focused Next that turns on by itself throws nothing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDemo(page);
  await page.getByRole('checkbox', { name: 'Select Wrenfold - Harborview' }).check();
  await button(page, 'Load the sample file').click();
  await button(page, 'Next').click();
  await button(page, 'Fix them for me').or(button(page, /Errors$/)).first().click();
  await button(page, 'Fix them for me').click();
  await button(page, 'Next').focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(tiles(page).nth(1)).toHaveText('0', { timeout: 15_000 });
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled', 'true');
  expect(errors).toEqual([]);
});

test('with no errors left, the list says so and leads back to all rows', async ({ page }) => {
  await openDemo(page);
  await toReady(page);
  await button(page, 'Close').click();
  await expect(page.getByText('No errors left.')).toBeInViewport();
  await expect(page.getByText('No distributors match this search.')).toHaveCount(0);
  await button(page, 'Show all rows').click();
  await expect(page.locator('.dm-pager')).toContainText('1–25 of 25');
  await expect(button(page, /Valid$/)).toBeFocused();
  await page.getByLabel('Search distributors').fill('zzz');
  await expect(page.getByText('No distributors match this search.')).toBeVisible();
});

test('Next says why it is off, also to the keyboard', async ({ page }) => {
  await openDemo(page);
  const next = button(page, 'Next');
  await next.focus();
  await expect(page.getByRole('tooltip')).toHaveText('Choose a store and upload a distributor file to continue');
  await expect(page.getByRole('tooltip')).toBeVisible();
  await next.click({ force: true });
  await expect(page.getByText('Migration Destinations')).toBeVisible();
});

test('a visitor can bring a file, and gets the templates and an export back', async ({ page }) => {
  await openDemo(page);
  const choose = page.locator('input[type="file"]');
  await choose.setInputFiles({ name: 'suppliers.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toHaveText('Unsupported file type. Use CSV or XLSX.');

  const saved = async (name: string) => {
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, name).click()]);
    return { name: download.suggestedFilename(), path: await download.path() };
  };
  for (const [label, name] of [['Download CSV Template', 'distributor-migration-template.csv'], ['Download Excel Template', 'distributor-migration-template.xlsx']] as const) {
    const template = await saved(label);
    expect(template.name).toBe(name);
    await choose.setInputFiles({ name, mimeType: '', buffer: readFileSync(template.path) });
    await expect(page.getByRole('alert')).toHaveText('The file only has the example row. Replace it with your distributors, then upload it again.');
    await expect(button(page, 'Use the sample file')).toBeVisible();
  }

  await button(page, 'Export Distributors').click();
  await page.getByRole('button', { name: /Source store/ }).click();
  await page.getByRole('option', { name: 'Wrenfold - Harborview' }).click();
  const file = await saved('Export CSV');
  expect(file.name).toBe('wrenfold-harborview-distributor-export.csv');
  await expect(page.getByText('Exported 21 distributors. Skipped 1 inactive distributor')).toBeVisible();
  await choose.setInputFiles({ name: file.name, mimeType: 'text/csv', buffer: readFileSync(file.path) });
  await page.getByRole('checkbox', { name: 'Select Wrenfold - Harborview' }).check();
  await expect(guide(page)).toHaveText('Press Next, and the page checks every cell. Your file stays in this browser tab.');
  await button(page, 'Next').click();
  await expect(tiles(page)).toHaveText(['21', '0', '0', '1']);
});

const MEASURED = [
  { width: 1456, height: 811, scroll: 149, boxes: [
    ['h1', 76, 82, 157, 24], ['.wz-body', 59, 137, 1397, 601], ['.wz-line', 309, 93, 507, 2], ['.wz-card', 76, 12, 1341, 508],
    ['.wz-search', 1008, 101, 384, 40], ['.wz-stores', 101, 153, 1291, 274], ['.dm-export .k-btn', 1224, 455, 168, 40],
    ['.wz-card__end .k-btn', 984, 565, 214, 40], ['.dm-drop', 101, 625, 1291, 88], ['.dm-drop .k-btn', 171, 643, 89, 32], ['.wz-foot .is-off', 1361, 755, 71, 40],
  ] },
  { width: 1024, height: 800, scroll: 0, boxes: [
    ['.wz-card', 76, 161, 909, 508], ['.wz-search', 576, 250, 384, 40], ['.wz-stores', 101, 302, 859, 274], ['.dm-export .k-btn', 792, 604, 168, 40], ['.wz-foot .is-off', 929, 744, 71, 40],
  ] },
] as const;

test('after an unchanged template, the sample file is the way on', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('checkbox', { name: 'Select Wrenfold - Harborview' }).check();
  const [template] = await Promise.all([page.waitForEvent('download'), button(page, 'Download CSV Template').click()]);
  await page.locator('input[type="file"]').setInputFiles({ name: 'template.csv', mimeType: 'text/csv', buffer: readFileSync(await template.path()) });
  await expect(guide(page)).toContainText("That file can’t be used.");
  await button(page, 'Use the sample file').click();
  await expect(guide(page)).toContainText('Five cells in this file are wrong on purpose');
  await button(page, 'Next').click();
  await expect(page.locator('.dm-tiles')).toBeVisible();
});

test('Setup has the real sizes', async ({ playwright, baseURL }) => {
  only('desktop');
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  for (const { width, height, scroll, boxes } of MEASURED) {
    const page = await browser.newPage({ viewport: { width, height }, baseURL });
    await openDemo(page);
    await page.addStyleTag({ content: '.guide { display: none !important } .demo > astro-island { grid-template-rows: minmax(0, 1fr) !important }' });
    await page.evaluate((top) => {
      [...document.querySelectorAll('.wz-stores tbody tr')].slice(4).forEach((row) => row.remove());
      document.querySelector('.wz-body')!.scrollTop = top;
    }, scroll);
    for (const [selector, ...real] of boxes) {
      const box = (await page.locator(selector).first().boundingBox())!;
      [box.x, box.y, box.width, box.height].forEach((value, index) => {
        expect.soft(Math.abs(value - real[index]!), `${selector} at ${width}: ${JSON.stringify(box)}`).toBeLessThanOrEqual(1);
      });
    }
  }
  await browser.close();
});

const sideways = (page: Page) => page.evaluate(() => {
  const middle = document.querySelector('.wz-body')!;
  return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, middle.scrollWidth - middle.clientWidth);
});

test('nothing scrolls sideways, except the grid in its own box', async ({ page }) => {
  only('desktop');
  test.setTimeout(120_000);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto(DEMO);
    await ready(page);
    expect.soft(await sideways(page), `Setup at ${width}`).toBeLessThanOrEqual(0);
    await toReady(page);
    const dialog = page.getByRole('dialog', { name: 'Store Details' });
    expect.soft(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth), `Store Details at ${width}`).toBeLessThanOrEqual(0);
    await button(page, 'Close').click();
    expect.soft(await sideways(page), `Review at ${width}`).toBeLessThanOrEqual(0);
    await button(page, 'Next').click();
    await button(page, 'Confirm Import').click();
    await expect(page.getByRole('heading', { name: 'Import in Progress' })).toBeVisible();
    expect.soft(await sideways(page), `Import at ${width}`).toBeLessThanOrEqual(0);
    await page.evaluate(() => sessionStorage.clear());
  }
});

test('everything that a phone shows is big enough to tap', async ({ page }) => {
  only('phone');
  await page.setViewportSize({ width: 348, height: 675 });
  await openDemo(page);
  const small = () => page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, select, input:not([type="checkbox"], [type="file"])')]
      .filter((element) => element.checkVisibility() && !element.closest('.wz-step'))
      .map((element) => ({ name: element.textContent || element.id, height: Math.round(element.getBoundingClientRect().height) }))
      .filter(({ height }) => height < 44));
  expect(await small()).toEqual([]);
  await toErrors(page);
  expect(await small()).toEqual([]);
  await button(page, 'Find an error').click();
  await expect(tiles(page).first()).toBeInViewport();
});

test('with reduced motion nothing animates, and the demo still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  await toReady(page);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('the first load is light, and moves nothing', async ({ page }) => {
  only('desktop');
  const responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
  await page.waitForLoadState('networkidle');
  const parts = await Promise.all(responses.filter((response) => response.ok() && !response.url().startsWith('data:')).map(async (response) => ({
    path: new URL(response.url()).pathname,
    bytes: response.url().endsWith('.woff2') ? (await response.body()).length : gzipSync(await response.body()).length,
  })));
  const total = parts.reduce((sum, { bytes }) => sum + bytes, 0);
  const list = parts.map(({ path, bytes }) => `${bytes} ${path}`).join('\n');
  expect(list, 'the Excel code waits for a click').not.toMatch(/xlsx/);
  expect(list, 'Review, Import, and the dialogs wait for the first press or key').not.toMatch(/\/later\.[\w-]+\.js/);
  expect(list, 'nothing needs the bold font: the wordmark uses the system bold').not.toMatch(/roboto-700/);
  expect(total, `bytes in ${parts.length} files:\n${list}`).toBeLessThanOrEqual(90 * 1024);
  test.info().annotations.push({ type: 'weight', description: `${(total / 1024).toFixed(1)} KB` });
  console.log(`first load: ${(total / 1024).toFixed(1)} KB\n${list}`);
});

test('ready in under 1 s on fast 4G', async ({ page }) => {
  only('desktop');
  const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.documentElement.dataset.ready && document.querySelector('.guide button:not([aria-disabled="true"])')) {
        Object.assign(window, { readyAt: performance.now() });
      }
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
    await expect.poll(() => page.evaluate(() => (window as unknown as { readyAt?: number }).readyAt ?? 0)).toBeGreaterThan(0);
    times.push(Math.round(await page.evaluate(() => (window as unknown as { readyAt: number }).readyAt)));
  }
  console.log(`ready after ${times.join(', ')} ms`);
  expect(times.toSorted((a, b) => a - b)[1], `ready after ${times.join(', ')} ms`).toBeLessThan(1000);
});

test('the keyboard can skip the demo or hundreds of supplier fields', async ({ page }) => {
  await page.goto(PROJECT);
  const skip = page.getByRole('link', { name: 'Skip live demo' });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#after-demo')).toBeFocused();
  await openDemo(page);
  await toErrors(page);
  await button(page, 'Store Details').focus();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Skip supplier rows')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Exit')).toBeFocused();
});

test('back to Setup cancels every remaining sample repair', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await toErrors(page);
  await button(page, 'Fix them for me').click();
  await button(page, /Setup\s*, done/).click();
  await button(page, 'Next').click();
  await page.waitForTimeout(2100);
  await expect(tiles(page)).toHaveText(['18', '7', '4', '0']);
});

test('a blocked download reports the failure without leaving Setup', async ({ page }) => {
  only('desktop');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(/\/later\.[\w-]+\.js$/, (route) => route.abort());
  await openDemo(page);
  await button(page, 'Set it up for me').click();
  await button(page, 'Next').click();
  await expect(guide(page)).toContainText('didn’t load');
  await expect(page.getByText('Migration Destinations')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a saved import never shows an empty Setup first', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await toImport(page);
  let allowLoad!: () => void;
  const held = new Promise<void>((resolve) => { allowLoad = resolve; });
  await page.route(/\/later\.[\w-]+\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  const laterRequest = page.waitForRequest(/\/later\.[\w-]+\.js$/);
  await page.reload({ waitUntil: 'commit' });
  await laterRequest;
  await expect(page.locator('astro-island')).not.toHaveAttribute('ssr');
  await expect(page.getByText('Migration Destinations')).toBeHidden();
  await expect(page.locator('html')).toHaveClass(/has-import/);
  allowLoad();
  await expect(page.getByRole('heading', { name: 'Import in Progress' })).toBeVisible();
  await expect(storeCard(page, 'Old Mill')).toContainText(/Distributor 1\d\/25/, { timeout: 15_000 });
  expect(await layoutShift(page)).toBe(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('a keyboard can resize a column in both directions', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await toErrors(page);
  const grip = page.getByRole('separator', { name: /^Resize / }).first();
  const width = Number(await grip.getAttribute('aria-valuenow'));
  await grip.focus();
  await page.keyboard.press('ArrowRight');
  await expect(grip).toHaveAttribute('aria-valuenow', String(width + 16));
  await page.keyboard.press('ArrowLeft');
  await expect(grip).toHaveAttribute('aria-valuenow', String(width));
});

test('single clicks can make a column wider and narrower, and a drag still works', async ({ page }) => {
  only('desktop');
  await openDemo(page);
  await toErrors(page);
  const grip = page.getByRole('separator', { name: /^Resize / }).first();
  const width = async () => Number(await grip.getAttribute('aria-valuenow'));
  const start = await width();
  await grip.click();
  const wider = page.getByRole('menuitem', { name: 'Wider' });
  await wider.click();
  await wider.click();
  expect(await width()).toBeGreaterThan(start);
  const [most, narrower] = [await width(), page.getByRole('menuitem', { name: 'Narrower' })];
  await narrower.click();
  await narrower.click();
  expect(most).toBeGreaterThan(start);
  expect(await width()).toBe(start);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(grip).toBeFocused();

  const at = (await grip.boundingBox())!;
  await page.mouse.move(at.x + 4, at.y + 10);
  await page.mouse.down();
  await page.mouse.move(at.x + 44, at.y + 10, { steps: 4 });
  await page.mouse.up();
  expect(await width()).toBe(start + 40);
  await expect(page.getByRole('menu')).toBeHidden();
});

test('a slow workbook cannot overwrite a newer CSV', async ({ page }) => {
  only('desktop');
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const reader = /\/xlsx-read\.[\w-]+\.js$/;
  await page.route(reader, async (route) => {
    await held;
    await route.abort();
  });
  await openDemo(page);
  const choose = page.locator('input[type="file"]');
  const pending = page.waitForRequest(reader);
  await choose.setInputFiles({ name: 'old.xlsx', mimeType: '', buffer: Buffer.from('invalid') });
  await pending;
  const sample = readFileSync('src/demos/distributor-migration/data/sample-distributors.csv');
  await choose.setInputFiles({ name: 'fresh.csv', mimeType: 'text/csv', buffer: sample });
  await expect(page.getByText('Loaded fresh.csv')).toBeVisible();
  const failed = page.waitForEvent('requestfailed', (request) => reader.test(request.url()));
  release();
  await failed;
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Loaded fresh.csv')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const successfulWrites of [0, 2]) {
  test(`no reload suggestion when storage stops after ${successfulWrites} saves`, async ({ page }) => {
    only('desktop');
    await page.addInitScript((allowed) => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'distributor-migration' && --allowed < 0) throw new DOMException('Storage blocked');
        write.call(this, key, value);
      };
    }, successfulWrites);
    await openDemo(page);
    await toImport(page);
    await expect(guide(page)).toContainText('can’t save progress');
    await expect(button(page, 'Reload the page')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('distributor-migration'))).toBeNull();
  });
}
