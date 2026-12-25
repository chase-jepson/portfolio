import { gzipSync } from 'node:zlib';
import { AA_MARK, AA_TEXT, contrastOf } from './helpers/contrast';
import { expect, test, type Page } from '@playwright/test';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';
import { AFTER_DOUBLE_PRESS_MS, DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/migration-rules/';
const PROJECT = '/work/migration-rules/';
const MAX_LOAD_KB = 90;
const WIDTHS = [278, 300, 320, 348, 360, 390, 430, 640, 700, 768, 860, 900, 901, 942, 1001, 1038, 1440];

const guide = (page: Page) => page.getByRole('region', { name: 'What to try' });
const press = (page: Page, name: string) => guide(page).getByRole('button', { name }).click();
const mistakes = (page: Page) => page.locator('.mg-count');
const rules = (page: Page) => page.getByRole('dialog', { name: 'Org Rules' });
const matches = (page: Page) => rules(page).getByRole('list', { name: 'Products that match' }).getByRole('listitem');
const row = (page: Page, name: string) => page.locator('.mr-row', { hasText: name });
const placeOf = (page: Page, name: string) => row(page, name).evaluate((element) => [...element.querySelectorAll('select')].map(({ value }) => value).join(' / '));
const isPhone = () => test.info().project.name === 'phone';

async function open(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toHaveCount(1);
}

async function saveTwigRule(page: Page) {
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await press(page, 'Keep it out for me');
  await expect(rules(page).getByText('5 rows match · 5 rows change')).toBeVisible();
  await expect(matches(page)).toHaveCount(3);
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
}

const closeRules = async (page: Page) => {
  if (await rules(page).isVisible()) await rules(page).getByRole('button', { name: 'Close the rules' }).click();
};

test('the visitor teaches one rule, the preview catches the jar, and the next file arrives sorted', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await open(page);
  await expect(page.locator('.mr-row.is-wrong')).toHaveCount(0);
  await press(page, 'Show the hidden mistakes');
  await expect(page.locator('.mr-row.is-wrong')).toHaveCount(7);
  await expect(mistakes(page)).toContainText('7');

  await press(page, 'Write the rule');
  await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
  await expect(rules(page).locator('summary')).toHaveText('View 3 examples');
  await expect(matches(page)).toHaveCount(3);
  await expect(matches(page).last()).toHaveText('Twiggy Lane 3.5g Jar');
  await expect(matches(page).last(), 'the name that gives it away is on the screen').toBeInViewport();

  await press(page, 'Keep it out for me');
  await expect(rules(page).getByText('5 rows match · 5 rows change')).toBeVisible();
  await expect(rules(page).getByText('Twiggy Lane 3.5g Jar')).toHaveCount(0);
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await expect(mistakes(page)).toContainText('3');
  await expect(page.locator('.mr-row.is-lit')).toHaveCount(5);
  expect(await placeOf(page, 'Velvet Canoe Twig 1g')).toBe('Preroll / Flower');
  expect(await placeOf(page, 'Twiggy Lane 3.5g Jar')).toBe('Flower / Pre-Pack');

  await press(page, 'Load the next export');
  await expect(row(page, 'Banana Comet Twig 1g')).toBeInViewport();
  expect(await placeOf(page, 'Banana Comet Twig 1g')).toBe('Preroll / Flower');
  await expect(page.locator('.mr-row')).toHaveCount(22);
  expect(errors).toEqual([]);
});

for (const kind of DOUBLE_PRESSES) {
  test(`a double press on the guide shows one thing at a time, so the false match stays on screen (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await open(page);
    const first = guide(page).locator('.mg-btn.is-first');
    await doublePress(first, kind);
    await expect(mistakes(page)).toContainText('7');
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await expect(first).toHaveText('Write the rule');
    await expect(rules(page)).toBeHidden();

    await doublePress(first, kind);
    await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await expect(matches(page).last()).toHaveText('Twiggy Lane 3.5g Jar');
    await press(page, 'Keep it out for me');
    await expect(rules(page).getByText('5 rows match · 5 rows change')).toBeVisible();
  });
}

test('off the suggested path, the guide warns, says what a hand edit did, and repairs both', async ({ page }) => {
  await open(page);
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await press(page, 'Keep it out for me');
  await expect(guide(page)).toContainText('Now save the rule.');
  await rules(page).getByRole('button', { name: 'Remove condition 2' }).click();
  await expect(guide(page)).toContainText('Two of them aren’t pre-rolls.');
  await press(page, 'Keep them out for me');
  await expect(guide(page)).toContainText('Now save the rule.');
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await expect(mistakes(page)).toContainText('3');
  await closeRules(page);

  const jar = row(page, 'Twiggy Lane 3.5g Jar');
  if (isPhone()) await jar.getByRole('button', { name: /Twiggy/ }).click();
  await jar.getByLabel(/^Category/).selectOption('Preroll');
  await expect(guide(page)).toContainText('Twiggy Lane was right until you changed it by hand.');
  await press(page, 'Undo it for me');
  await expect(mistakes(page)).toContainText('3');
  expect(await placeOf(page, 'Twiggy Lane 3.5g Jar')).toBe('Flower / Pre-Pack');
});

test('a rule under a broader one never fires until it moves up', async ({ page }) => {
  await open(page);
  await saveTwigRule(page);
  await press(page, 'Write the dipped rule');
  await expect(rules(page).getByLabel('Value').last()).toHaveValue('infused, dipped');
  await expect(rules(page).getByText('0 rows match · 0 rows change')).toBeVisible();
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await expect(rules(page).getByText('⚠ Never fires — rule 1 above it already matches every product this rule would match. Move this rule above it to use it.')).toBeVisible();
  await rules(page).getByRole('button', { name: 'Move rule 2 up' }).click();
  await expect(rules(page).getByText('Never fires')).toHaveCount(0);
  await expect(mistakes(page)).toContainText('2');

  await press(page, 'Add both rules');
  await expect(mistakes(page)).toContainText('0');
  await press(page, 'Try a stricter state');
  await closeRules(page);
  await expect(row(page, 'Banana Comet Loose Flower').getByText('Your rule set Flower / Bulk Flower.')).toBeVisible();
  await row(page, 'Banana Comet Loose Flower').getByRole('button', { name: /Banana Comet/ }).click();
  await expect(page.getByText('Set by org rule 3')).toBeVisible();
  await expect(page.getByText('Set by state rule')).toBeVisible();
});

test('the visitor can save the mistake, see what it broke, and repair the rule', async ({ page }) => {
  await open(page);
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
  await expect(matches(page)).toHaveCount(3);
  await expect(rules(page).getByRole('button', { name: 'Create Rule' })).toBeEnabled();
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await expect(mistakes(page)).toContainText('4');
  await expect(row(page, 'Twiggy Lane 3.5g Jar')).toHaveClass(/is-wrong/);
  await press(page, 'Fix the rule for me');
  await expect(rules(page).getByText('5 rows match · 5 rows change')).toBeVisible();
  await expect(matches(page)).toHaveCount(3);
  await rules(page).getByRole('button', { name: 'Save Rule' }).click();
  await expect(mistakes(page)).toContainText('3');
  await expect(row(page, 'Twiggy Lane 3.5g Jar')).not.toHaveClass(/is-wrong/);
});

test('a rule can be written with the keyboard alone', async ({ page }) => {
  await open(page);
  const options = page.getByRole('button', { name: 'Options' });
  await options.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Rules', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rules(page)).toBeVisible();
  const add = rules(page).getByRole('button', { name: 'New Rule' });
  await add.focus();
  await page.keyboard.press('Enter');
  await rules(page).getByLabel('Value').focus();
  await page.keyboard.type('twig');
  await expect(rules(page).getByText('Add a condition and a target to preview which rows this rule would change.')).toBeVisible();
  await rules(page).getByLabel('Category', { exact: true }).selectOption('Preroll');
  await rules(page).getByLabel('Subcategory', { exact: true }).selectOption('Flower');
  await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
  await expect(rules(page).locator('details')).not.toHaveAttribute('open');
  await rules(page).getByLabel('Value').press('Enter');
  if (!isPhone()) {
    await expect(rules(page).getByRole('cell', { name: '6 rows' })).toHaveText('6');
    await expect(rules(page).getByRole('button', { name: /Move rule/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
  }
  await expect(rules(page)).toBeHidden();
  await expect(options).toBeFocused();
});

test('a draft survives Escape until the visitor chooses to discard it', async ({ page }) => {
  await open(page);
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await expect(matches(page)).toHaveCount(3);
  await rules(page).getByRole('button', { name: 'Done' }).focus();
  await page.keyboard.press('Escape');
  await rules(page).getByRole('button', { name: 'Keep Editing' }).click();
  await expect(rules(page).getByLabel('Value').last()).toHaveValue('twig');
  await rules(page).getByRole('button', { name: 'Done' }).click();
  await rules(page).getByRole('button', { name: 'Discard' }).click();
  await expect(rules(page)).toBeHidden();
  await expect(mistakes(page)).toContainText('7');
});

test('the rows that ask a person take an answer', async ({ page }) => {
  await open(page);
  const tile = (name: string) => page.getByRole('button', { name: new RegExp(`^\\d+ ?${name}$`) });
  await tile('Warnings').click();
  await expect(page.locator('.mr-row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Confirm Midnight Kazoo Minis 2.5g 14pk' }).click();
  await expect(tile('Warnings')).toContainText('2');
  await tile('Errors').click();
  const amount = page.getByLabel(/^Amount of Sleep Drops/);
  await amount.fill('lots');
  await amount.press('Enter');
  await expect(page.getByText('Enter a number above 0.')).toBeVisible();
  await amount.fill('300');
  await amount.press('Enter');
  await expect(tile('Errors')).toContainText('0');
  await expect(page.getByText('Nothing left here.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all' }).click();
  await page.getByRole('searchbox').fill('no such thing');
  await expect(page.getByText('No products match this search.')).toBeVisible();
});

test('a hand fix does not survive the next file', async ({ page }) => {
  await open(page);
  await press(page, 'Show the hidden mistakes');
  if (isPhone()) await row(page, 'Velvet Canoe Twig 1g').getByRole('button').click();
  await page.getByLabel('Category of Velvet Canoe Twig 1g', { exact: true }).selectOption('Preroll');
  await expect(mistakes(page)).toContainText('6');
  await expect(guide(page)).toContainText('The next file brings it back.');
});

test('the guide offers no rule repair for a jar moved by hand', async ({ page }) => {
  await open(page);
  await saveTwigRule(page);
  await closeRules(page);
  const jar = 'Twiggy Lane 3.5g Jar';
  if (isPhone()) await row(page, jar).getByRole('button').click();
  await page.getByLabel(`Category of ${jar}`, { exact: true }).selectOption('Preroll');
  await expect(row(page, jar)).toHaveClass(/is-wrong/);
  await expect(guide(page).getByRole('button', { name: 'Fix the rule for me' })).toHaveCount(0);
  await press(page, 'Load the next export');
  await expect(page.locator('.mr-row')).toHaveCount(22);
  expect(await placeOf(page, jar)).toBe('Flower / Pre-Pack');
});

test('the Hub says Unavailable when a source is gone', async ({ page }) => {
  await open(page);
  if (isPhone()) {
    await saveTwigRule(page);
    await press(page, 'Load the next export');
    await press(page, 'See the Migration Hub');
  } else await page.getByRole('button', { name: 'Exit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lantern & Vale' })).toBeVisible();
  await expect(page.locator('.mh-summary dd')).toHaveText(['0', '1', '0 of 4', '0']);
  await press(page, 'Cut the inventory source');
  await expect(page.locator('.mh-summary dd')).toHaveText(['0', '1', 'Unavailable', '0']);
  if (!isPrivateDataMissing) expect(brokenRules((await page.locator('body').textContent())!, privateRules('migration-hub'))).toEqual([]);

  await page.getByRole('button', { name: 'New Migration' }).click();
  await expect(page.getByText('A catalog migration is already open')).toBeVisible();
  await page.getByRole('button', { name: 'Operations Dashboard' }).click();
  await expect(guide(page)).toContainText('The dashboard is for managers');
  await page.getByRole('button', { name: 'Activity' }).click();
  await expect(page.getByText('No recent migration activity.')).toBeVisible();
  await page.getByRole('button', { name: 'Overview' }).click();
  await page.locator('.mh-card').getByRole('button', { name: 'View Migration' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Migrate Catalog' })).toBeVisible();
});

test('nothing scrolls sideways at any width', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  test.setTimeout(240_000);
  const check = async (state: string, width: number) => {
    const wide = await page.evaluate(() => {
      const room = document.documentElement.clientWidth;
      const boxes = [document.documentElement, ...document.querySelectorAll<HTMLElement>('.wz-body, .mr-panel__body, .mh-body, .mh-scroll')];
      const isCut = [...document.querySelectorAll('button, select, input')].filter((element) => element.checkVisibility() && element.getBoundingClientRect().right > room + 1);
      return [...boxes.filter((box) => box.scrollWidth > box.clientWidth).map((box) => box.className || 'page'), ...isCut.map((element) => element.outerHTML.slice(0, 80))];
    });
    expect.soft(wide, `${state} at ${width}px`).toEqual([]);
  };
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    await saveTwigRule(page);
    await check('the grid', width);
    await press(page, 'Write the dipped rule');
    await expect(rules(page).getByLabel('Value').last()).toHaveValue('infused, dipped');
    await check('the rules', width);
    await rules(page).getByRole('button', { name: 'Cancel' }).click();
    await press(page, 'Load the next export');
    await press(page, 'See the Migration Hub');
    await check('the Hub', width);
  }
});

test('the project page has room for the demo at every width', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PROJECT);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
    const frame = page.frameLocator('.demo-panel iframe:visible');
    await expect(frame.getByRole('button', { name: 'Show the hidden mistakes' })).toBeVisible();
    expect.soft(await frame.locator('html').evaluate((html) => html.scrollWidth - html.clientWidth), `demo at ${width}px`).toBe(0);
  }
});

test('phones get large targets and type that does not zoom', async ({ page }) => {
  test.skip(!isPhone(), 'only for phones');
  await open(page);
  await press(page, 'Show the hidden mistakes');
  const small = () => page.evaluate(() => {
    const targets = [...document.querySelectorAll<HTMLElement>('.mg button, .mg-switch, .mr-tile, .mr-options button, .mr-panel button, .mr-panel select, .mr-panel input, .mr-confirm, .mr-grid select, .mr-grid input')];
    return targets.filter((element) => element.checkVisibility()).flatMap((element) => {
      const after = getComputedStyle(element, '::after');
      const height = Math.max(element.getBoundingClientRect().height, parseFloat(after.height) || 0);
      const isField = element.matches('select, input[type="text"]');
      const tooSmall = height < 44 && !element.matches('[role="switch"]');
      return tooSmall || (isField && parseFloat(getComputedStyle(element).fontSize) < 16) ? [`${element.getAttribute('aria-label') ?? element.textContent}: ${height}`] : [];
    });
  });
  expect(await small()).toEqual([]);
  await press(page, 'Write the rule');
  await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
  await expect(matches(page)).toHaveCount(3);
  expect(await small()).toEqual([]);
});

test('with reduced motion the rule is there at once, and nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await expect(matches(page)).toHaveCount(3, { timeout: 400 });
  await expect(rules(page).getByText('6 rows match · 6 rows change')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('the first load is light and nothing shifts', async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on('response', (response) => {
    if (response.status() !== 200) return;
    sizes.push(response.body().then((body) => (/font/.test(response.headers()['content-type'] ?? '') ? body.length : gzipSync(body).length)));
  });
  await delayScripts(page);
  await open(page);
  expect(await layoutShift(page)).toBe(0);
  const total = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0) / 1024;
  test.info().annotations.push({ type: 'weight', description: `${total.toFixed(1)} KB` });
  expect(total).toBeGreaterThan(20);
  expect(total).toBeLessThan(MAX_LOAD_KB);
});

test('the page says what is true beside its numbers', async ({ page }) => {
  await page.goto(PROJECT);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Catalog Migration Service');
  const highlights = page.locator('.highlight');
  await expect(highlights).toHaveCount(4);
  await expect(highlights.first().locator('dd')).toHaveText('One rule');
  await expect.soft(highlights.first().locator('dt')).toHaveText('moves a whole group, in later files too');
  await expect.soft(highlights.nth(1).locator('dd')).toHaveText('A preview');
  await expect.soft(highlights.nth(1).locator('dt')).toHaveText('counts the matches and shows sample names');
  await expect(page.getByText(/it.s in production\. No customer has been migrated with it yet\.$/)).toBeVisible();
});

test('the keyboard can go directly from review tools past the product rows', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Options' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Skip product rows' })).toBeFocused();
  await page.keyboard.press('Enter');
  const afterRows = isPhone() ? page.locator('.mr-count') : page.getByRole('button', { name: 'Exit', exact: true });
  await expect(afterRows).toBeFocused();
  await expect(afterRows).toBeInViewport();
});

test('a saved rule has a switch and delete words that are easy to see', async ({ page }) => {
  await open(page);
  await saveTwigRule(page);
  await press(page, 'Write the dipped rule');
  await expect(page.locator('.mr-rule').first()).toBeVisible();
  const toggle = page.locator('.mr-rule .k-switch').first();
  for (const state of ['on', 'off']) {
    await toggle.evaluate((box) => Promise.all(box.getAnimations({ subtree: true }).map(({ finished }) => finished)));
    await toggle.evaluate((box: HTMLElement) => { box.style.color = getComputedStyle(box, '::before').backgroundColor; });
    expect(await contrastOf(toggle), state).toBeGreaterThanOrEqual(AA_MARK);
    if (state === 'on') await toggle.click();
  }
  await page.locator('.mr-rule__actions').getByRole('button', { name: /^Delete/ }).first().click();
  expect(await contrastOf(page.locator('.mr-rule__actions p')), 'warning').toBeGreaterThanOrEqual(AA_TEXT);
  const remove = page.getByRole('button', { name: 'Delete rule' });
  await remove.hover();
  expect(await contrastOf(remove), 'button').toBeGreaterThanOrEqual(AA_TEXT);
});
