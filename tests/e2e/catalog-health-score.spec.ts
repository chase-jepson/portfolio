import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { EXAMPLE_LIMITS, bandLimits } from '../fixtures/catalog-health-score/band-limits';
import { listFiles } from './dist-files';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/catalog-health-score/';
const MAX_FIRST_LOAD = 90 * 1024;
const SIZES = [[320, 675], [390, 675], [348, 675], [278, 480], [768, 675], [1024, 675], [1440, 675]] as const;
const DRAWER_AROUND = 2 * Math.PI * 18.04;
const RED = ['rgb(252, 165, 165)', 'rgb(220, 38, 38)'];
const AMBER = ['rgb(252, 211, 77)', 'rgb(217, 119, 6)'];
const GREEN = ['rgb(169, 224, 121)', 'rgb(92, 148, 50)'];
async function expectArc(fill: Locator, colors: string[]) {
  await expect(fill).toHaveCSS('stroke-linecap', 'round');
  expect(await fill.evaluate((circle) => {
    const gradient = circle.getAttribute('stroke')!.slice(5, -1);
    return Array.from(document.getElementById(gradient)!.querySelectorAll('stop'), (stop) => getComputedStyle(stop).stopColor);
  })).toEqual(colors);
}
const TAG = 'Invented products, real points, example color limits. I rebuilt the rings and card from the extension. The drawer is from December 2026.';

const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const drawerOf = (page: Page, name = 'Sunday Static') => page.getByRole('dialog', { name });
const bigRing = (page: Page) => page.locator('.chs-badge__ring');
const note = (page: Page) => page.locator('.chs-note');

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  return errors;
}

async function drawnShare(page: Page): Promise<number> {
  return page.locator('.chs-badge__ring .chs-ring__fill').evaluate((fill, around) => 1 - parseFloat(getComputedStyle(fill).strokeDashoffset) / around, DRAWER_AROUND);
}

async function choose(page: Page, drawer: Locator, field: RegExp, option: string) {
  await button(drawer, field).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function addPhoto(page: Page) {
  await button(page, 'Take me there').click();
  await expect(button(drawerOf(page), 'Upload Images')).toBeFocused();
  await button(drawerOf(page), 'Upload Images').click();
}

test('the best moment: one photo takes Sunday Static from 0 to 44, and the ring fills and turns red', async ({ page }) => {
  const errors = await open(page);
  await expect(page.getByRole('img', { name: 'Health score 0 of 100, Needs Work' })).toHaveCount(1);
  await button(page, 'Open Sunday Static').click();
  await expect(bigRing(page)).toHaveAttribute('aria-label', /^Health score 0 of 100, Needs Work/);
  expect(await drawnShare(page)).toBeCloseTo(0, 2);

  await addPhoto(page);
  await expect(bigRing(page)).toHaveAttribute('aria-label', /^Health score 44 of 100, Needs Work/);
  await expect(bigRing(page).locator('.chs-ring__number')).toHaveText('44');
  await expect.poll(() => drawnShare(page)).toBeCloseTo(0.44, 2);
  await expectArc(bigRing(page).locator('.chs-ring__fill'), RED);
  await expect(note(page)).toHaveText(/^One photo: 0 to 44\./);
  await expect(page.locator('tr', { hasText: 'Sunday Static' }).getByRole('img', { name: /^Health score 0 of 100/ })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the ring is red for Needs Work, amber for Fair, and green for Strong', async ({ page }) => {
  await open(page);
  const fill = (name: string) => page.locator('tr', { hasText: name }).locator('.chs-ring__fill');
  await expect(page.getByRole('img', { name: 'Health score 74 of 100, Fair' })).toHaveCount(1);
  await expectArc(fill('Apricot Postcard'), RED);
  await expectArc(fill('Blue Accordion'), AMBER);
  await expectArc(fill('Cloud Ladder'), GREEN);
});

test('the tag says what is invented and what is rebuilt, at 278 and at 1118 px', async ({ page }) => {
  for (const [width, height] of [[278, 512], [1118, 720]] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    const tag = page.locator('.chs-tag');
    await expect(tag, `${width}`).toHaveText(TAG);
    await expect(tag, `${width}`).toBeInViewport({ ratio: 1 });
  }
});

test('a 278 by 512 frame (a 320 px phone) shows a ring in its first screen', async ({ page }) => {
  await page.setViewportSize({ width: 278, height: 512 });
  await open(page);
  await expect(page.getByRole('img', { name: 'Health score 71 of 100, Fair' })).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Open Sunday Static')).toBeInViewport({ ratio: 1 });
});

test('the main path reaches 100, and the list shows it after the save', async ({ page }) => {
  await open(page);
  await button(page, 'Open Sunday Static').click();
  const drawer = drawerOf(page);
  await addPhoto(page);
  const steps: [() => Promise<unknown>, number][] = [
    [() => choose(page, drawer, /^Classification/, 'Sativa'), 60],
    [() => choose(page, drawer, /^Subcategory/, 'Single Preroll'), 65],
    [() => drawer.getByLabel('Description').fill('Rolled fresh in small batches and sealed in a glass tube. Great for sharing with friends on a quiet weekend.'), 74],
    [async () => {
      await choose(page, drawer, /^Effects/, 'Uplifted');
      await page.keyboard.press('Escape');
      await choose(page, drawer, /^Flavor/, 'Berry');
      await page.keyboard.press('Escape');
    }, 86],
    [() => drawer.getByLabel('Description').fill('Sunday Static is a sativa preroll from Night Orchard with a ripe berry flavor. Shoppers often pick it for an uplifted start to a slow morning.'), 100],
  ];
  for (const [step, score] of steps) {
    await step();
    await expect(bigRing(page)).toHaveAttribute('aria-label', new RegExp(`^Health score ${score} of 100`));
  }
  await expect(note(page)).toHaveText(/^100\. Every check passes/);

  await bigRing(page).click();
  await expect(page.locator('.chs-card')).toContainText('Strong · 100/100');
  await expect(page.locator('.chs-card__wins')).toHaveCount(0);
  await button(page, 'Close the Health Score').click();
  await button(drawer, 'Save').click();
  await expect(drawer.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await expect(page.getByText('Product saved')).toHaveCount(0);
  const row = page.locator('tr', { hasText: 'Sunday Static' });
  await expect(row.getByRole('img', { name: 'Health score updating' })).toHaveCount(1);
  await expect(row.getByRole('img', { name: 'Health score 100 of 100, Strong' })).toHaveCount(1);
});

test('the guide takes you back to Activate when the last size is off', async ({ page }) => {
  await open(page);
  await button(page, 'Open Sunday Static').click();
  const sku = drawerOf(page).locator('[data-section="sku"]');
  await button(sku, 'Deactivate').click();
  await expect(note(page)).toContainText('0, Needs Work. No size counts.');
  await button(page, 'Take me there').click();
  await expect(button(sku, 'Activate')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(note(page)).toContainText('Start with a photo.');
});

test('the card opens on hover or a tap, stays when pinned, and lists only the new tips', async ({ page }, { project }) => {
  await open(page);
  await button(page, 'Open Sunday Static').click();
  const card = page.getByRole('group', { name: 'Health Score details' });
  if (project.name !== 'phone') {
    await bigRing(page).hover();
    await expect(card).toBeVisible();
    await page.mouse.move(5, 5);
    await expect(card).toBeHidden();
  }
  await bigRing(page).click();
  await expect(card).toContainText('Needs Work · 0/100');
  await expect(card.locator('.chs-card__close')).toHaveText('Pinned');
  await expect(card.locator('.chs-card__caps').first()).toHaveText('Breakdown');
  await expect(card.locator('.chs-card__label')).toHaveText(['Product Details', 'Description', 'Image', 'Attributes']);
  await expect(card.locator('.chs-card__count')).toHaveText('12');
  await expect(card.locator('li[data-check="imageExists"]')).toHaveText("Add a product photo. It’s worth more than anything else on this list.");
  await expect(card).not.toContainText('%');

  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(drawerOf(page)).toBeVisible();
});

test('a size that pulls the average down shows its own ring, and sizes that don\'t count say why', async ({ page }) => {
  await open(page);
  await button(page, 'Ginger Telescope').click();
  const drawer = drawerOf(page, 'Ginger Telescope');
  await expect(bigRing(page)).toHaveAttribute('aria-label', /^Health score 71 of 100, Fair/);
  await expect(note(page)).toContainText('the 4 pack has no photo');
  const sizes = drawer.locator('[data-section="sku"]');
  const sizeRing = sizes.locator('.chs-size');
  await expect(sizeRing).toHaveAttribute('aria-label', 'This size on its own: 100 of 100');
  await sizes.getByRole('tab', { name: '10 mg - 4 Pack' }).click();
  await expect(sizeRing).toHaveAttribute('aria-label', 'This size on its own: 42 of 100');
  await sizes.getByRole('tab', { name: '10 mg - Sample' }).click();
  await expect(sizeRing).toContainText('Not counted: Sample');
  await sizes.getByRole('tab', { name: 'Loose can' }).click();
  await expect(sizeRing).toContainText('Not counted: From a pack');
});

test('store supplies get no score, and closing with changes asks first', async ({ page }) => {
  await open(page);
  await expect(page.locator('tr', { hasText: 'Paper Exit Bag' }).getByRole('img', { name: 'No health score: not inventory' })).toHaveCount(1);
  await button(page, 'Open Sunday Static').click();
  await addPhoto(page);
  await button(drawerOf(page), 'Close').click();
  await page.getByRole('dialog', { name: 'UNSAVED CHANGES' }).getByRole('button', { name: 'No', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('tr', { hasText: 'Sunday Static' }).getByRole('img', { name: /^Health score 0 of 100/ })).toHaveCount(1);
});

test('with two sizes, the guide opens the one without a photo', async ({ page }) => {
  await open(page);
  await button(page, 'Open Sunday Static').click();
  const drawer = drawerOf(page);
  await drawer.getByRole('tab', { name: 'SKU', exact: true }).click();
  await button(drawer, /Add SKU$/).first().click();
  await drawer.getByLabel('Total Amount').fill('2');
  await button(drawer, 'Upload Images').click();
  await expect(note(page)).toContainText('1 of 2 sizes has no photo yet.');
  await button(page, 'Take me there').click();
  await expect(drawer.getByLabel('Total Amount')).toHaveValue('1');
  await expect(button(drawer, 'Upload Images')).toBeFocused();
  await button(drawer, 'Upload Images').click();
  await expect(note(page)).toContainText('44, Needs Work.');
});

test('an impossible amount, count, or price says so and blocks the save', async ({ page }) => {
  await open(page);
  await button(page, 'Cloud Ladder').click();
  const drawer = drawerOf(page, 'Cloud Ladder');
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

test('typing while a description generates keeps the typing', async ({ page }) => {
  await open(page);
  await button(page, 'Cloud Ladder').click();
  const drawer = drawerOf(page, 'Cloud Ladder');
  const box = drawer.getByRole('textbox', { name: 'Description', exact: true });
  await drawer.getByRole('button', { name: 'Generate Description' }).click();
  await box.fill('Keep this copy');
  await expect(drawer.getByRole('button', { name: 'Generate Description' })).toBeEnabled();
  await page.waitForTimeout(1200);
  await expect(box).toHaveValue('Keep this copy');
  await drawer.getByRole('button', { name: 'Generate Description' }).click();
  await expect(box).toHaveValue(/^Cloud Ladder is a /);
});

test('the guide slides the drawer, and never moves the project page around the frame', async ({ page }) => {
  await page.goto('/work/catalog-health-score/');
  await page.evaluate(() => window.scrollBy(0, document.querySelector('iframe[data-src]')!.getBoundingClientRect().top - 150));
  const frame = page.frameLocator('iframe[data-src]');
  await expect(button(frame.locator('body'), 'Open Sunday Static')).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);
  await button(frame.locator('body'), 'Open Sunday Static').click();
  const upload = frame.getByRole('dialog', { name: 'Sunday Static' }).getByRole('button', { name: 'Upload Images', exact: true });
  await expect(upload).toBeAttached();
  await button(frame.locator('body'), 'Take me there').click();
  await expect(upload).toBeFocused();
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  expect(await upload.evaluate((element) => {
    const box = element.closest('.k-drawer__body')!.getBoundingClientRect();
    const own = element.getBoundingClientRect();
    return own.top >= box.top && own.bottom <= box.bottom;
  })).toBe(true);
});

test('Shift+Tab skips the covered list only while the drawer fills the stage', async ({ page }) => {
  await page.setViewportSize({ width: 348, height: 675 });
  await open(page);
  const rowButton = button(page, 'Sunday Static');
  await rowButton.press('Enter');
  await expect(drawerOf(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(bigRing(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.pc-page :focus')).toHaveCount(0);
  await expect(button(page, 'Data')).toBeFocused();
  const list = page.locator('.pc-page');
  await expect(list).toHaveJSProperty('inert', true);
  await page.setViewportSize({ width: 761, height: 675 });
  await expect(list).toHaveJSProperty('inert', false);
  await page.setViewportSize({ width: 760, height: 675 });
  await expect(list).toHaveJSProperty('inert', true);
  await button(drawerOf(page), 'Close').click();
  await expect(rowButton).toBeFocused();
});

test('the whole path works from the keyboard', async ({ page }) => {
  await open(page);
  await button(page, 'Open Sunday Static').focus();
  await page.keyboard.press('Enter');
  await expect(bigRing(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Health Score details' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Health Score details' })).toBeHidden();
  await expect(bigRing(page)).toBeFocused();

  await button(page, 'Take me there').focus();
  await page.keyboard.press('Enter');
  await expect(button(drawerOf(page), 'Upload Images')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bigRing(page)).toHaveAttribute('aria-label', /^Health score 44 of 100/);
  await button(page, 'Take me there').focus();
  await page.keyboard.press('Enter');
  await expect(button(drawerOf(page), /^Classification/)).toBeFocused();
});

test('the data view shows the first guess, the links, and what they can\'t prove', async ({ page }) => {
  await open(page);
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Data' }).click();
  const view = page.getByRole('region', { name: 'First guess, then the data' });
  await expect(view.locator('.chs-weights tbody tr')).toHaveCount(4);
  await expect(view.locator('.chs-weights tbody tr').first()).toContainText('Image');
  await expect(view.locator('.chs-links tbody tr')).toHaveCount(15);
  await expect(view).toContainText('I excluded samples, promotions, inactive products and sales I couldn’t match to a product.');
  await expect(view).toContainText('It does not show that filling them in causes sales.');
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Catalog' }).click();
  await expect(button(page, 'Sunday Static')).toBeVisible();
});

test('a data view that can\'t load says so, and the catalog stays', async ({ page }) => {
  await page.route(/\/DataView\.[\w-]+\.js/, (route) => route.abort());
  await open(page);
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Data' }).click();
  await expect(note(page)).toContainText('didn’t load');
  await expect(button(page, 'Sunday Static')).toBeVisible();
});

test('a product that can\'t open says so, and the guide\'s button stays to try again', async ({ page }) => {
  await open(page);
  await page.context().setOffline(true);
  await button(page, 'Open Sunday Static').click();
  await expect(note(page)).toHaveText('The product didn’t open. Check the connection, then try again.');
  await expect(button(page, 'Open Sunday Static')).toBeVisible();
  await page.context().setOffline(false);
  await button(page, 'Open Sunday Static').click();
  await expect(drawerOf(page)).toBeVisible();
});

test('loading never takes the focus or moves the page, and the rings pulse until they are scored', async ({ page }) => {
  await delayScripts(page);
  await page.goto(DEMO);
  await expect(page.getByRole('img', { name: 'Health score loading' }).first()).toBeVisible();
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  await expect(page.getByRole('img', { name: 'Health score 71 of 100, Fair' })).toHaveCount(1);
  expect(await layoutShift(page)).toBe(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('nothing sticks out sideways at any width', async ({ page }) => {
  test.setTimeout(120_000);
  const measure = (where: string) =>
    page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished));
      const root = document.documentElement;
      const stage = [...document.querySelectorAll<HTMLElement>('.chs-stage')].find((each) => !each.hidden)!;
      const card = document.querySelector('.chs-card')?.getBoundingClientRect();
      return { page: root.scrollWidth - root.clientWidth, stage: stage.scrollWidth - stage.clientWidth, card: card ? Math.min(card.left, root.clientWidth - card.right) : 0 };
    }).then((sizes) => ({ where, ...sizes }));
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await open(page);
    const results = [await measure(`${width} list`)];
    await button(page, 'Open Sunday Static').click();
    await bigRing(page).click();
    results.push(await measure(`${width} card`));
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Data' }).click();
    results.push(await measure(`${width} data`));
    for (const { where, ...sizes } of results) {
      expect(sizes.page, `${where}: page`).toBeLessThanOrEqual(0);
      expect(sizes.stage, `${where}: stage`).toBeLessThanOrEqual(0);
      expect(sizes.card, `${where}: card inside the frame`).toBeGreaterThanOrEqual(0);
    }
  }
});

test('with reduced motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await button(page, 'Open Sunday Static').click();
  await addPhoto(page);
  await bigRing(page).click();
  const moving = await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length);
  expect(moving).toBe(0);
  expect(await drawnShare(page)).toBeCloseTo(0.44, 2);
});

test('controls are big enough for a thumb', async ({ page }, { project }) => {
  test.skip(project.name !== 'phone', 'phone only');
  await open(page);
  await button(page, 'Open Sunday Static').click();
  await addPhoto(page);
  await bigRing(page).click();
  const close = button(page, 'Close the Health Score');
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.locator('.chs-card').evaluate((card) => Promise.all(card.getAnimations().map((animation) => animation.finished.then(() => undefined))));
  const { width, height } = (await close.boundingBox())!;
  expect({ width, height }).toEqual({ width: 44, height: 44 });
  for (const control of await page.locator('.chs-views button:visible').all()) {
    const box = (await control.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.chs-bar button, .chs-badge__ring, .chs-card__close, .chs-images button')]
      .filter((element) => element.checkVisibility())
      .filter((element) => Math.round(element.getBoundingClientRect().height) < 32 || (!element.closest('.chs-images, .chs-card') && Math.round(element.getBoundingClientRect().height) < 40))
      .map((element) => `${element.className}: ${element.textContent!.slice(0, 20)}`),
  );
  expect(small).toEqual([]);
});

test('the first load stays light until the first interaction loads the drawer, data and bold font', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop', 'the same files on every device');
  const early: Promise<number>[] = [];
  const late: string[] = [];
  let isReady = false;
  const weigh = async (response: Response) => {
    const body = await response.body();
    return response.url().endsWith('.woff2') ? body.length : gzipSync(body, { level: 9 }).length;
  };
  const earlyUrls: string[] = [];
  page.on('response', (response) => {
    if (isReady) late.push(response.url());
    else early.push(weigh(response)), earlyUrls.push(response.url());
  });
  await open(page);
  await expect(page.getByRole('img', { name: 'Health score 71 of 100, Fair' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const total = (await Promise.all(early)).reduce((sum, size) => sum + size, 0);
  console.log(`Catalog first load: ${total} bytes`);
  expect(total).toBeGreaterThan(20 * 1024);
  expect(total, `${Math.round(total / 1024)} KB`).toBeLessThanOrEqual(MAX_FIRST_LOAD);
  const deferred = [/\/later\.[\w-]+\.js/, /\/DataView\.[\w-]+\.js/, /roboto-700/];
  for (const asset of deferred) expect(earlyUrls.filter((url) => asset.test(url))).toEqual([]);

  isReady = true;
  await button(page, 'Open Sunday Static').click();
  await expect(drawerOf(page)).toBeVisible();
  for (const asset of deferred) await expect.poll(() => late.some((url) => asset.test(url)), String(asset)).toBe(true);
  await expect(page.locator('.k-wordmark')).toHaveCSS('font-weight', '700');
  expect(await page.evaluate(() => document.fonts.check('700 15px Roboto'))).toBe(true);
});

test('the built site holds only the example color limits', () => {
  test.skip(test.info().project.name !== 'desktop', 'one build, one check');
  const found = listFiles('dist').filter((file) => /\.(html|js|json)$/.test(file)).flatMap((file) => bandLimits(readFileSync(file, 'utf8')));
  expect([...new Set(found)].sort()).toEqual([...EXAMPLE_LIMITS].sort());
});
