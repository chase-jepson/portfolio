import { gzipSync } from 'node:zlib';
import { expect, test, type Page, type Response } from '@playwright/test';
import { button, card, DEMO_PATH, hint, MONDAY, openDemo, openMenu, openPlan, PAGE_PATH, partsOutside, TOUR as TOUR_NAME, TOUR_STEPS } from './helpers/help-demo';
import { TOUR } from '../../src/demos/help-inside-the-app/logic/tour';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO_WEIGHT_MAX = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
const RUNS = 3;
const SIZES = [[320, 278, 480], [390, 348, 675], [768, 686, 614], [1024, 942, 614], [1440, 1038, 720]] as const;
const TAP_SIZE = 44;

const tip = (page: Page) => page.getByRole('group', { name: /^Guide, step/ });
const isLit = (page: Page, target: string) =>
  page.evaluate(async (name) => {
    await Promise.all(document.getAnimations().map((animation) => animation.finished));
    const part = document.querySelector(`[data-tour="${name}"]`)!;
    const { left, top, width, height } = part.getBoundingClientRect();
    return part.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  }, target);
const onlyOn = (project: string, why: string) => test.skip(test.info().project.name !== project, why);

async function runTour(page: Page, count = TOUR_STEPS.length) {
  for (const { does } of TOUR_STEPS.slice(0, count)) await does(page);
}

async function pickDate(page: Page, iso: string) {
  await button(page, 'The date picker').click();
  await button(page, 'Schedule Your Migration').click();
  await page.getByLabel('Pick a migration date').fill(iso);
  await button(page, 'Confirm').click();
}

test('the tour moves by itself each time the visitor clicks the real button', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));

  await openMenu(page);
  for (const [index, { name, does }] of TOUR_STEPS.entries()) {
    await does(page);
    await expect(hint(page), name).toHaveText(new RegExp(`^${index + 1} of 6\\.`));
    if (index > 0) {
      await expect(tip(page), name).toBeVisible();
      expect(await isLit(page, TOUR[index]!.target), `${name}: the real part is bright`).toBe(true);
    }
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0);
  }
  await button(page, 'Save').click();
  await expect(tip(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '66 Collections' })).toBeVisible();
  await expect(page.locator('.hd-list tbody tr').first()).toContainText('Movie Night');
  expect(problems).toEqual([]);
});

test('a brand picked before the category counts: the tour goes on to Save', async ({ page }) => {
  await openMenu(page);
  await runTour(page, 4);
  await page.getByLabel('Product collection name').fill('Movie Night');
  await TOUR_STEPS[5]!.does(page);
  await expect(hint(page)).toHaveText(/^4 of 6\./);
  await button(page, 'Edible').click();
  await expect(hint(page)).toHaveText(/^6 of 6\./);
  await button(page, 'Save').click();
  await expect(page.getByRole('heading', { name: '66 Collections' })).toBeVisible();
});

test('the date picker says why a Friday does not work, then writes the email', async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => Object.assign(window, { open: () => Object.assign(window, { __opened: true }) }));
  await pickDate(page, '2026-12-25');
  await expect(page.getByRole('alert')).toHaveText('Please select a Monday, Tuesday, or Wednesday within the next 2 weeks.');

  await button(page, 'Try a Tuesday').click();
  await expect(page.getByLabel('Pick a migration date')).toHaveValue('2026-12-22');
  await button(page, 'Confirm').click();
  const mail = page.getByRole('region', { name: 'New email' });
  await expect(mail).toContainText('Wickerby - Schedule Catalog Migration');
  await expect(page.locator('.hd-mail__body span')).toBeEmpty();
  await expect(page.locator('.hd-mail__body')).toContainText('Requested migration date (after hours): 12/22/2026');

  await button(page, 'Send').click();
  await expect(mail).toHaveCount(0);
  expect(await page.evaluate(() => '__opened' in window)).toBe(false);
  await expect(page.locator('[href^="mailto:"]')).toHaveCount(0);
});

test('the X of the date picker shows up after three seconds, and Escape waits for it too', async ({ page }) => {
  await page.clock.install({ time: MONDAY });
  await page.goto(DEMO_PATH);
  await button(page, 'The date picker').click();
  await expect(card(page)).toBeVisible();
  await page.clock.runFor(2900);
  await expect(card(page).getByRole('button', { name: 'Close' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeVisible();
  await page.clock.runFor(200);
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(card(page)).toHaveCount(0);
  await button(page, 'Show it again').click();
  await expect(card(page)).toBeVisible();
});

test('the menu fits the page, and All Resources leads to the other two', async ({ page }) => {
  await openMenu(page);
  await expect(card(page).locator('tbody tr')).toHaveCount(8);
  await button(page, 'All Resources').click();
  await card(page).getByRole('button', { name: 'Organization Settings' }).click();
  await expect(card(page).locator('tbody tr')).toHaveCount(10);
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(button(page, 'Help')).toBeFocused();

  if (test.info().project.name === 'phone') return;
  await button(page, 'Discounts').click();
  await button(page, 'Help').click();
  await expect(card(page)).toHaveAccessibleName('Welcome to Discounts');
});

test('the icons without a rebuilt target still answer', async ({ page }) => {
  await openMenu(page);
  await button(page, 'Launch guide: Edit a Product').click();
  await expect(hint(page)).toContainText('one tour');
  await button(page, 'Read article: Edit a Product').click();
  await expect(hint(page)).toContainText('help center');
  await button(page, 'Watch video: Edit a Product').click();
  await expect(card(page)).toContainText('Create and Edit a Product');
  await button(page, 'Next').click();
  await expect(card(page)).toContainText('Activate and Deactivate Products');
  await button(page, 'Done').click();
  await expect(card(page)).toHaveCount(0);
});

test('the sketch is one press away, and leads to the menu that I built from it', async ({ page }) => {
  await openPlan(page);
  await button(page, 'See what I built from this sketch').click();
  await expect(card(page)).toHaveAccessibleName('Welcome to Catalog');
});

test('the whole map opens in place of the sketch', async ({ page }) => {
  await openPlan(page);
  await button(page, 'See the whole map').click();
  const map = page.getByRole('img', { name: /^My map of the help system/ });
  await expect(map).toBeVisible();
  await expect.poll(() => map.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const legend = page.getByRole('complementary', { name: 'Words on the map' });
  await expect(legend).toBeVisible();
  await expect(legend).toContainText('Added for this site');
  await expect(legend).toContainText('G/V/A');
  await button(page, 'Back to the sketch').click();
  await expect(page.getByRole('heading', { name: 'Welcome to Organization Settings' })).toBeVisible();
});

test('the whole tour works with the keyboard alone', async ({ page }) => {
  onlyOn('desktop', 'a keyboard needs no phone');
  await openMenu(page);
  await button(page, `Launch guide: ${TOUR_NAME}`).focus();
  await page.keyboard.press('Enter');
  await expect(card(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Proceed')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Add Collection')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Close the guide')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Add Collection')).toBeFocused();
  await expect(button(page, 'Add Collection')).toHaveAccessibleDescription(/^Welcome to Collections!/);
  await page.keyboard.press('Enter');
  await button(page, 'Create').press('Enter');

  await expect(page.getByLabel('Product collection name')).toBeFocused();
  await page.keyboard.type('Movie Night');
  await button(page, 'Edible').press('Enter');
  await expect(button(page, 'Filter of the included rule 1')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Values of the included rule 1')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(button(page, 'Save')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '66 Collections' })).toBeVisible();
});

test('the tour never scrolls the project page around the demo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(MONDAY);
  await page.goto(PAGE_PATH);
  const frame = page.locator('.demo-panel iframe:visible');
  await frame.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(frame).toBeInViewport({ ratio: 1 });
  const demo = page.frameLocator('.demo-panel iframe:visible');
  await expect(demo.locator('.hd')).toHaveAttribute('data-ready', 'true');
  const scrollY = () => page.evaluate(() => window.scrollY);
  const start = await scrollY();

  await button(demo, 'The help menu').click();
  await expect(card(demo)).toHaveAccessibleName('Welcome to Catalog');
  expect(await scrollY(), 'the menu').toBe(start);
  for (const [index, { name, does }] of TOUR_STEPS.entries()) {
    await does(demo);
    await expect(hint(demo), name).toHaveText(new RegExp(`^${index + 1} of 6\\.`));
    expect(await scrollY(), name).toBe(start);
  }
  await button(demo, 'Save').click();
  await expect(demo.getByRole('heading', { name: '66 Collections' })).toBeVisible();
  expect(await scrollY(), 'the saved list').toBe(start);
});

test('a visitor who picks the category first moves on with the name, and keeps every letter', async ({ page }) => {
  onlyOn('desktop', 'a keyboard needs no phone');
  await openMenu(page);
  await runTour(page, 4);
  await button(page, 'Edible').click();
  await expect(hint(page)).toHaveText(/^4 of 6\./);
  const name = page.getByLabel('Product collection name');
  await name.click();
  await page.keyboard.type('Movie Night');
  await expect(hint(page)).toHaveText(/^5 of 6\./);
  await expect(name).toHaveValue('Movie Night');
});

test('deleting the name takes the tour back to it, and the tour can still finish', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openMenu(page);
  await runTour(page, 4);
  await button(page, 'Global').click();
  const name = page.getByLabel('Product collection name');
  await name.fill('X');
  await expect(hint(page)).toHaveText(/^5 of 6\./);
  await name.press('Backspace');
  await expect(hint(page)).toContainText('4 of 6. Type a name.');
  await expect(name).toBeFocused();
  await name.fill('Movie Night');
  await TOUR_STEPS.at(-1)!.does(page);
  await expect(hint(page)).toHaveText(/^6 of 6\./);
  await button(page, 'Save').click();
  await expect(page.getByRole('heading', { name: '66 Collections' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('on the smallest phone, the menu opens with the tour’s row in sight', async ({ page }) => {
  onlyOn('phone', 'the frame of a 320 px phone');
  await page.setViewportSize({ width: 278, height: 480 });
  await openMenu(page, false);
  await expect(button(page, `Launch guide: ${TOUR_NAME}`)).toBeInViewport({ ratio: 1 });
});

test('Escape ends the tour and leaves the app usable', async ({ page }) => {
  await openMenu(page);
  await runTour(page, 4);
  await page.keyboard.press('Escape');
  await expect(tip(page)).toHaveCount(0);
  await button(page, 'Cancel').click();
  await expect(page.getByRole('heading', { name: '65 Collections' })).toBeVisible();
});

test('only the bright part of the page takes a click', async ({ page }) => {
  onlyOn('desktop', 'the same code on every device');
  await openMenu(page);
  await runTour(page, 2);
  const name = (await button(page, 'Flower Friday').boundingBox())!;
  await page.mouse.click(name.x + name.width / 2, name.y + name.height / 2);
  await expect(page.getByRole('heading', { name: /Automated Collection/ })).toHaveCount(0);
  await expect(tip(page)).toBeVisible();
});

test('the cards have the sizes and the places of the real ones', async ({ page }) => {
  onlyOn('desktop', 'sets the size of the real window');
  await page.setViewportSize({ width: 1456, height: 863 });
  await openMenu(page, false);
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  const top = 52;
  const near = async (selector: string, [x, y, width, height]: number[]) => {
    const box = (await page.locator(selector).boundingBox())!;
    const gaps = [box.x - x!, box.y - top - y!, box.width - width!, box.height - height!].map(Math.abs);
    expect(Math.max(...gaps), `${selector}: ${JSON.stringify(box)}`).toBeLessThanOrEqual(1);
  };
  await near('.k-help', [776, 60, 620, 611]);
  await near('.k-help tbody tr:nth-child(8)', [800, 561, 572, 35]);
  await near('.k-help__all', [800, 607, 100, 30]);
  await runTour(page, 1);
  await near('.k-walk', [1131, 75, 250, 165.5]);
  await button(page, 'Proceed').click();
  await near('.k-tip', [898, 79.5, 380, 107.5]);
  await near('[data-tour="add"]', [1288, 80, 136, 35]);
});

test('the top bar stays in place while the tour scrolls the form', async ({ page }) => {
  onlyOn('laptop', 'the low window');
  await openMenu(page);
  for (const { name, does } of TOUR_STEPS) {
    await does(page);
    expect((await page.locator('.k-topbar').boundingBox())!.y, name).toBe(52);
    if (name === 'the question') continue;
    const [box, view] = [(await tip(page).boundingBox())!, page.viewportSize()!];
    expect(box.y, name).toBeGreaterThanOrEqual(52);
    expect(box.y + box.height, name).toBeLessThanOrEqual(view.height);
  }
});

test('nothing sticks out sideways, in any state, at any width', async ({ page }) => {
  onlyOn('desktop', 'sets its own widths');
  test.slow();
  for (const [screen, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await openDemo(page, false);
    await expect(button(page, 'Proceed')).toBeInViewport({ ratio: 1 });
    const check = async (state: string) => expect.soft(await partsOutside(page), `${state} at ${width}px`).toEqual([]);
    await check('the first card');
    await button(page, 'The plan').click();
    await check('the sketch');
    await button(page, 'See the whole map').click();
    await check('the whole map, with its legend');
    await button(page, 'Back to the sketch').click();
    await button(page, 'See what I built').click();
    await expect(card(page)).toBeVisible();
    await check('the menu');
    await button(page, 'All Resources').click();
    await check('the picker');
    await card(page).getByRole('button', { name: 'Catalog' }).click();
    for (const { name, does } of TOUR_STEPS) {
      await does(page);
      await expect(page.getByText(/^\d of 6\./)).toBeVisible();
      await check(name);
    }
    await button(page, 'Save').click();
    await check('the saved list');
    await pickDate(page, '2026-12-25');
    await check('the date form');
    await button(page, 'Try a Tuesday').click();
    await button(page, 'Confirm').click();
    await expect(button(page, 'Send')).toBeVisible();
    await check('the email');

    await page.setViewportSize({ width: screen, height: 800 });
    await page.goto(PAGE_PATH);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect.soft(contentWidth, `project page at ${screen}px`).toBeLessThanOrEqual(screen);
  }
});

test('every control on a phone has 44 px to tap', async ({ page }) => {
  onlyOn('phone', 'fingers only');
  await openDemo(page);
  const small = () =>
    page.evaluate((size) => {
      const reaches = (element: Element) => {
        const { width, height } = element.getBoundingClientRect();
        const { content, inset } = getComputedStyle(element, '::after');
        const extra = content === 'none' ? 0 : Math.max(0, -parseFloat(inset) || 0);
        return width + 2 * extra >= size - 0.5 && height + 2 * extra >= size - 0.5;
      };
      return [...document.querySelectorAll('.hd button')]
        .filter((element) => element.checkVisibility() && !element.closest('[inert]') && !(element as HTMLButtonElement).disabled)
        .filter((element) => !reaches(element) && !element.matches('.k-icon-btn, .hd-values, .hd-list__name'))
        .map((element) => element.getAttribute('aria-label') ?? element.textContent);
    }, TAP_SIZE);
  expect.soft(await small(), 'the first card').toEqual([]);
  await button(page, 'The plan').click();
  expect.soft(await small(), 'the sketch').toEqual([]);
  await button(page, 'See what I built').click();
  await expect(card(page)).toBeVisible();
  expect.soft(await small(), 'the menu').toEqual([]);
  await button(page, 'Watch video: Add a Product').click();
  expect.soft(await small(), 'the video').toEqual([]);
  await card(page).getByRole('button', { name: 'Catalog', exact: true }).click();
  for (const { name, does } of TOUR_STEPS) {
    await does(page);
    expect.soft(await small(), name).toEqual([]);
  }
  await button(page, 'Save').click();
  expect.soft(await small(), 'the list').toEqual([]);
  await pickDate(page, '2026-12-22');
  expect.soft(await small(), 'the email').toEqual([]);
});

test('with less motion, the email is there at once and nothing slides', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openMenu(page);
  await runTour(page, 2);
  for (const selector of ['.hd-shade', '.hd-tip']) await expect(page.locator(selector)).toHaveCSS('transition-duration', '0s');
  await page.evaluate(() => Object.assign(window, { setInterval: () => { throw new Error('the email must not be typed'); } }));
  await pickDate(page, '2026-12-22');
  await expect(page.locator('.hd-mail__body span')).toBeEmpty();
  await expect(page.locator('.hd-mail')).toHaveCSS('animation-name', 'none');
});

const loadedWeights = (page: Page) =>
  page.evaluate(() => [...document.fonts].filter(({ family, status }) => family === 'Roboto' && status === 'loaded').map(({ weight }) => weight).sort());

for (const intent of ['hover', 'focus'] as const) {
  test(`the first card has its own font from the start, and the semibold comes on ${intent}`, async ({ page, request }) => {
    const links = (await (await request.get(DEMO_PATH)).text()).match(/<link\b[^>]*>/g) ?? [];
    expect(links.filter((link) => link.includes('roboto-') && link.includes('rel="preload"'))).toHaveLength(3);
    await openDemo(page);
    await expect.poll(() => loadedWeights(page)).toEqual(['400', '500', '700']);
    if (intent === 'hover') await button(page, 'Proceed').hover();
    else await button(page, 'Proceed').focus();
    await expect.poll(() => loadedWeights(page)).toEqual(['400', '500', '600', '700']);
    await expect(hint(page)).toHaveText(/^1 of 6\./);
  });
}

test('the first load fits its budget', async ({ page }) => {
  onlyOn('desktop', 'the same files on every device');
  const responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  await openDemo(page);
  await page.waitForLoadState('networkidle');
  const files = await Promise.all(responses.map(async (response) => {
    const body = await response.body();
    const { pathname } = new URL(response.url());
    return { pathname, bytes: pathname.endsWith('.woff2') ? body.length : gzipSync(body).length };
  }));
  const list = files.map(({ pathname, bytes }) => `${bytes} ${pathname}`).join('\n');
  const total = files.reduce((sum, { bytes }) => sum + bytes, 0);
  console.log(`first load: ${total} bytes in ${files.length} files`);
  expect(list, 'the whole map loads later').not.toContain('map.');
  expect(total, list).toBeLessThanOrEqual(DEMO_WEIGHT_MAX);
});

test('ready in under a second on fast 4G', async ({ page }) => {
  onlyOn('desktop', 'the same files on every device');
  await page.addInitScript(() => {
    new MutationObserver((changes) => {
      if (changes.some(({ target }) => (target as HTMLElement).dataset.ready === 'true')) Object.assign(window, { __readyAt: performance.now() });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
  });
  const readyAt = () => page.evaluate(() => (window as unknown as { __readyAt?: number }).__readyAt);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  const times: number[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    await page.goto('about:blank');
    await page.goto(DEMO_PATH, { waitUntil: 'commit' });
    await expect.poll(readyAt).toBeGreaterThan(0);
    times.push(Math.round((await readyAt())!));
  }
  console.log(`ready after ${times.join(', ')} ms`);
  expect([...times].sort((a, b) => a - b)[1], `ready after ${times.join(', ')} ms`).toBeLessThan(READY_MAX_MS);
});

test('loading never shifts the layout, in the demo or on its page', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page), 'the demo').toBe(0);
  await page.goto(PAGE_PATH);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('.demo-panel iframe:visible').locator('.hd')).toHaveAttribute('data-ready', 'true');
  expect(await layoutShift(page), 'the project page').toBe(0);
});

test('the project page opens on the live tour, and one press moves it along', async ({ page }) => {
  await page.goto(PAGE_PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help inside the app');
  await expect(page.locator('.highlight')).toHaveCount(4);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator('.demo-panel iframe:visible');
  await expect(demo.locator('.hd')).toHaveAttribute('data-ready', 'true');
  await expect(card(demo)).toHaveAccessibleName('Start the guide');
  await expect(hint(demo)).toHaveText(/^1 of 6\./);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');

  await button(demo, 'Proceed').click();
  await expect(hint(demo)).toHaveText(/^2 of 6\./);
  await expect(button(demo, 'Add Collection')).toBeFocused();
});

test('Create carries the collection name through to the editor', async ({ page }) => {
  await openMenu(page);
  for (const step of TOUR_STEPS.slice(0, 3)) await step.does(page);
  await card(page).getByLabel('Product collection name').fill('Weekend shelf');
  await button(page, 'Create').click();
  await expect(page.getByLabel('Product collection name')).toHaveValue('Weekend shelf');
  await button(page, 'Edible').click();
  await expect(hint(page)).toContainText('5 of 6');
});
