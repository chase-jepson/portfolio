import { readFileSync } from 'node:fs';
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { listFiles } from './dist-files';
import { demoWeight } from './helpers/demo-weight';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/work/recommendation-prototype/';
const DEMO = '/demos/recommendation-prototype/';
const WIDTHS = [320, 360, 390, 430, 768, 960, 1024, 1440];
const FRAMES = [
  { name: '390 phone', width: 348, height: 675 },
  { name: '320 phone', width: 278, height: 480 },
  { name: 'tablet', width: 686, height: 760 },
  { name: 'laptop', width: 942, height: 614 },
  { name: 'desktop', width: 1038, height: 720 },
];
const MAX_GZIP_BYTES = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };

type Root = Page | FrameLocator;
const isDesktop = () => test.info().project.name === 'desktop';
const isPhone = () => test.info().project.name === 'phone';
const cards = (root: Root) => root.locator('.r-card:not(.r-skeleton)');
const card = (root: Root, lane: string) => root.locator(`.r-card[data-lane="${lane}"]`);
const lanes = (root: Root) => cards(root).evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.lane));
const pickShopper = (root: Root, name: string) => root.getByRole('button', { name, exact: true }).click();
const guideButton = (root: Root, name: string) => root.locator('.g-next', { hasText: name });

async function openDemo(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
  return errors;
}

test('the best moment: Jordan gets two cards, then a vape cartridge once the guardrails are off', async ({ page }) => {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');

  await expect(cards(frame)).toHaveCount(2);
  expect(await lanes(frame)).toEqual(['on-sale', 'replenishment-due']);
  await expect(card(frame, 'on-sale')).toContainText('Ginger Drops');
  await expect(frame.locator('.r-card .r-names b')).not.toContainText(['Cartridge']);

  await guideButton(frame, 'Turn the guardrails off').click();
  await expect(cards(frame)).toHaveCount(4);
  const onSale = card(frame, 'on-sale');
  await expect(onSale).toContainText('Citrus 510 Cartridge');
  await expect(onSale.locator('.r-why')).toHaveText('40% off');
  await expect(onSale).toHaveClass(/is-changed/);
  await expect(onSale).toBeInViewport();
  await expect(frame.locator('.g-say')).toContainText('Jordan has never vaped.');

  await guideButton(frame, 'Turn it back on').click();
  await expect(cards(frame)).toHaveCount(2);
  await expect(card(frame, 'on-sale')).toContainText('Ginger Drops');

  await pickShopper(frame, 'Sam');
  await expect(cards(frame)).toHaveCount(6);
  expect(await lanes(frame)).toEqual(['buy-again', 'on-sale', 'common-pair', 'similar', 'accessory-attach', 'replenishment-due']);
  await guideButton(frame, 'Next: Jordan').click();
  await expect(frame.locator('.r-board-note')).toContainText('Reading Jordan’s history');
  await expect(frame.locator('.r-count')).toHaveText('…');
  await expect(cards(frame)).toHaveCount(2);
});

const phraseInView = (root: Page, phrase: string) =>
  root.evaluate((text) => {
    const say = document.querySelector('.g-say')!;
    const walker = document.createTreeWalker(say, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent!.indexOf(text);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + text.length);
      const { top, bottom } = range.getBoundingClientRect();
      return top >= 0 && bottom <= document.documentElement.clientHeight;
    }
    return false;
  }, phrase);

for (const { width, height } of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
  test(`the best moment never scrolls the project page around the frame, at ${width} px`, async ({ page }) => {
    test.skip(!isPhone(), 'phone sizes');
    await page.setViewportSize({ width, height });
    await page.goto(PAGE);
    await page.evaluate(() => {
      const top = document.querySelector('.demo-panel iframe')!.getBoundingClientRect().top + scrollY;
      scrollTo(0, top - innerHeight * 0.4);
    });
    const frame = page.frameLocator('.demo-panel iframe:visible');
    await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');
    const before = await page.evaluate(() => scrollY);
    await expect(cards(frame)).toHaveCount(2);
    await guideButton(frame, 'Turn the guardrails off').click();
    await expect(card(frame, 'on-sale')).toContainText('Citrus 510 Cartridge');
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => scrollY), 'the project page moved').toBe(before);
  });
}

test('in a 320 phone’s frame, the best moment keeps “Jordan has never vaped” and the new card in view', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own size');
  await page.setViewportSize({ width: 278, height: 480 });
  await openDemo(page);
  await pickShopper(page, 'Jordan');
  await expect(cards(page)).toHaveCount(2);
  await guideButton(page, 'Turn the guardrails off').click();
  await expect(card(page, 'on-sale')).toContainText('Citrus 510 Cartridge');
  await page.waitForTimeout(1200);
  expect(await phraseInView(page, 'Jordan has never vaped.'), 'the line').toBe(true);
  await expect(card(page, 'on-sale').locator('.r-names b')).toBeInViewport();
});

const LABEL_SIZES = [
  { name: '390 phone', width: 348, height: 675 },
  { name: '320 phone', width: 278, height: 480 },
  { name: 'laptop', width: 942, height: 614 },
];

for (const { name, width, height } of LABEL_SIZES) {
  test(`both labels are on the first screen, in a frame for a ${name}`, async ({ page }) => {
    test.skip(!isDesktop(), 'sets its own size');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    await expect(page.locator('.g-tag')).toHaveText('Added for this site');
    await expect(page.locator('.g-tag')).toBeInViewport();
    const rebuilt = page.getByText(/board rebuilt from the prototype/i).filter({ visible: true }).first();
    await expect(rebuilt).toBeInViewport();
    expect(await rebuilt.evaluate((el) => el.closest('.r') === null), 'outside the register').toBe(true);
  });
}

test('my line after the best moment quotes the same discount as the card', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Jordan');
  await expect(cards(page)).toHaveCount(2);
  await guideButton(page, 'Turn the guardrails off').click();
  const percent = (await card(page, 'on-sale').locator('.r-why').textContent())!.match(/\d+% off/)![0];
  await expect(page.locator('.g-say')).toContainText(`a vape cartridge at ${percent}`);
  await expect(page.locator('.g-point')).toHaveText('Jordan has never vaped.');

  await card(page, 'on-sale').getByRole('button', { name: /^Refresh/ }).click();
  await expect(card(page, 'on-sale')).toContainText('Big Batch Gummies');
  await expect(page.locator('.g-text')).toHaveText('4 of 6 lanes have a card for Jordan. Off: guardrails.');
  await guideButton(page, 'Turn guardrails back on').click();
  await expect(cards(page)).toHaveCount(2);
});

test('the soft hyphen sits in this page’s heading only: not in a tab title, a preview, All work, or a link', async ({ page }) => {
  test.skip(!isDesktop(), 'reads the build once');
  const SOFT_HYPHEN = '\u00ad';
  const found = listFiles('dist')
    .filter((file) => file.endsWith('.html') || file.endsWith('.xml') || file.endsWith('.json'))
    .flatMap((file) => {
      const html = readFileSync(file, 'utf8');
      return [...html.matchAll(/[^<>]{0,40}\u00ad[^<>]{0,40}/g)].map(([text]) => `${file}: ${text}`);
    });
  expect(found).toEqual([`dist/work/recommendation-prototype/index.html: Product Recom${SOFT_HYPHEN}mendation Engine`]);
  await page.goto(PAGE);
  expect(await page.title()).toBe('Product Recommendation Engine · Development · Chase Jepson');
  expect(await page.locator('h1').textContent()).toBe(`Product Recom${SOFT_HYPHEN}mendation Engine`);
});

test('hovered product names meet AA contrast against the card', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Sam');
  const name = card(page, 'buy-again').locator('.r-names b');
  await name.hover();
  const contrast = await name.evaluate((el) => {
    const luminance = (rgb: string) => {
      const [r, g, b] = rgb.match(/\d+/g)!.map((value) => {
        const c = Number(value) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const text = luminance(getComputedStyle(el).color);
    const background = luminance(getComputedStyle(el.closest('.r-card')!).backgroundColor);
    return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
});

test('a card opens to the line to say, and Escape puts the focus back on it', async ({ page }) => {
  const errors = await openDemo(page);
  await pickShopper(page, 'Sam');
  await card(page, 'buy-again').locator('.r-card-main').click();
  const panel = page.getByRole('dialog');
  await expect(panel).toHaveAccessibleName('Recommendation Details');
  await expect(panel.locator('figcaption')).toHaveText('Talking point');
  await expect(panel.locator('blockquote')).toHaveText('You’ve had Moon Garden before. Want it again?');
  await expect(panel).toContainText('Sam bought it 3 times. The last time was 3 days ago.');
  await expect(page.locator('#panel-title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(card(page, 'buy-again').locator('.r-card-main')).toBeFocused();
  expect(errors).toEqual([]);
});

test('Escape closes the panel after a click on its text, and leaves it open under the race window', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('tab', { name: 'Menu' }).click();
  const opener = page.locator('[data-do="open-product"]').first();
  await opener.click();
  const panel = page.getByRole('dialog', { name: 'Why not this one?' });
  await panel.locator('.r-answer').click();
  await expect(page.locator('body')).toBeFocused();

  await page.locator('#race-open').evaluate((button: HTMLButtonElement) => button.click());
  const race = page.getByRole('dialog', { name: 'The speed fix, as a toy' });
  await expect(race).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(race).toBeHidden();
  await expect(panel).toBeVisible();

  await panel.locator('.r-answer').click();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('Why not this one? The menu answers for any product, with the rule that stopped it', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Jordan');
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole('tab', { name: 'Menu' }).click();
  await page.locator('[data-do="open-product"][data-id="car-citrus-510"]').click();
  const panel = page.getByRole('dialog', { name: 'Why not this one?' });
  await expect(panel.locator('.r-answer')).toHaveText('On Sale: Jordan hasn’t bought anything to vape in the last 180 days.');
  await expect(panel).toContainText('Added for this site');
  await panel.getByRole('button', { name: 'Close' }).click();

  await page.locator('[data-do="open-product"][data-id="tin-ginger-drops"]').click();
  await expect(panel.locator('.r-answer')).toHaveText('It’s on the board, in On Sale.');
});

test('the menu explains a refreshed product even when Similar has no card', async ({ page }) => {
  const errors = await openDemo(page);
  await pickShopper(page, 'Alex');
  await expect(card(page, 'on-sale')).toBeVisible();
  const menu = page.getByRole('tab', { name: 'Menu' });
  const panel = page.getByRole('dialog', { name: 'Why not this one?' });
  await menu.click();
  await page.locator('[data-do="open-product"][data-id="tin-mint-drops"]').click();
  await panel.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('tab', { name: /Suggestions/ }).click();
  const onSale = card(page, 'on-sale');
  await expect(onSale).toContainText('Ginger Drops');
  await onSale.getByRole('button', { name: /^Refresh/ }).click();
  await expect(onSale).toContainText('Pocket All-in-One');
  await menu.click();
  await page.locator('[data-do="open-product"][data-id="tin-ginger-drops"]').click();
  expect(errors).toEqual([]);
  await expect(panel.locator('.r-answer')).toContainText('Pocket All-in-One');
  await expect(panel.locator('.r-fates')).toContainText('Similar: I left this lane empty');
});

test('the register: add re-ranks, a refused add says why, dismiss and refresh change one card', async ({ page }) => {
  const errors = await openDemo(page);
  await pickShopper(page, 'Sam');
  await card(page, 'common-pair').getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.locator('.r-lines li')).toHaveCount(2);
  await expect(page.locator('.r-toast--done')).toHaveText('Added Quarry Preroll. The board re-ranked for the new cart.');
  await expect(page.locator('.g-say')).toContainText('lanes have a card for Sam');

  await page.getByRole('tab', { name: 'Menu' }).click();
  await page.locator('[data-do="open-product"][data-id="flo-porch-light-28g"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.locator('.r-toast--error')).toHaveText('Can’t add Porch Light: it needs 28 g, and Sam has 13 g left on the purchase limit.');
  await expect(page.locator('.r-lines li')).toHaveCount(2);

  await page.getByRole('tab', { name: /Suggestions/ }).click();
  await expect(card(page, 'on-sale')).toContainText('Apricot Static');
  await card(page, 'on-sale').getByRole('button', { name: /^Refresh/ }).click();
  await expect(card(page, 'on-sale')).toContainText('Evening Capsules');
  await expect(card(page, 'on-sale').getByRole('button', { name: /^Dismiss/ })).toHaveCount(0);
  await card(page, 'on-sale').getByRole('button', { name: /^View details/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Dismiss/ }).click();
  await expect(card(page, 'on-sale')).not.toContainText('Evening Capsules');
  await expect(page.locator('.r-toast--done')).toHaveText('Dismissed Evening Capsules for this sale.');
  expect(errors).toEqual([]);
});

test('Similar only offers refresh while another pick is available', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Riley');
  const similar = card(page, 'similar');
  const refreshSimilar = similar.getByRole('button', { name: /^Refresh/ });
  const refreshPair = card(page, 'common-pair').getByRole('button', { name: /^Refresh/ });
  await expect(refreshSimilar).toBeEnabled();
  await refreshPair.click();
  await expect(similar).toContainText('Peach Gummies');
  await expect(refreshSimilar).toBeDisabled();
  await refreshPair.click();
  await expect(refreshSimilar).toBeEnabled();
  await refreshSimilar.click();
  await expect(similar).toContainText('Plum Gummies');
});

test('an empty cart for a first visit leaves an empty board, and says so', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Morgan');
  await expect(cards(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Remove Salt Meadow' }).click();
  await expect(page.locator('.r-cart-empty')).toHaveText('The cart is empty.');
  await expect(page.locator('.r-empty')).toContainText('No recommendations to show right now.');
  await expect(page.locator('.r-count')).toHaveText('0');
});

test('the speed-fix race runs in a worker, says both lists match, and keeps the real numbers apart', async ({ page }) => {
  const errors = await openDemo(page);
  const opener = page.getByRole('button', { name: 'Race the speed fix' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'The speed fix, as a toy' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('slider').fill('2000');
  await expect(dialog.locator('#race-n')).toHaveText('2,000');
  await dialog.getByRole('button', { name: 'Race' }).click();
  await expect(dialog.locator('[data-race="status"]')).toContainText('Same answer: yes.', { timeout: 15_000 });
  await expect(dialog.locator('[data-race="status"]')).toContainText('on 2,000 invented products in your browser');
  const share = (bar: string) => dialog.locator(`[data-bar="${bar}"]`).evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--share')));
  expect(await share('slow')).toBe(1);
  expect(await share('fast')).toBeLessThan(1);
  await expect(dialog.locator('.race-real')).toContainText('made-up products');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  expect(errors).toEqual([]);
});

test('keyboard: the race button keeps the focus while it races, says that it is busy, and races again', async ({ page }) => {
  await openDemo(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/race-worker/, async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Race the speed fix' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'The speed fix, as a toy' });
  const go = dialog.locator('[data-race="go"]');
  const status = dialog.locator('[data-race="status"]');
  await dialog.getByRole('slider').fill('2000');
  await go.press('Enter');
  await expect(status).toContainText('Racing on 2,000 invented products');
  await expect(go).toBeFocused();
  await expect(go).toHaveText('Racing…');
  await expect.soft(go).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(go).toHaveText('Racing…');
  release();
  await expect(status).toContainText('Same answer: yes.', { timeout: 15_000 });
  await expect(go).toBeFocused();
  await expect(go).not.toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(status).toContainText('Same answer: yes.', { timeout: 15_000 });
  await expect(go).toHaveText('Race again');
  await expect(go).toBeFocused();
});

test('a race whose worker didn’t load says so, and runs at the next press', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: 'Race the speed fix' }).click();
  const dialog = page.getByRole('dialog', { name: 'The speed fix, as a toy' });
  const go = dialog.locator('[data-race="go"]');
  const status = dialog.locator('[data-race="status"]');
  await dialog.getByRole('slider').fill('2000');
  await page.context().setOffline(true);
  await go.press('Enter');
  await expect(status).toContainText('The race couldn’t run here');
  await expect(go).toBeEnabled();
  await expect(go).toHaveText('Race');
  await expect(go).toBeFocused();
  await page.context().setOffline(false);
  await go.click();
  await expect(status).toContainText('Same answer: yes.', { timeout: 15_000 });
  await expect(go).toHaveText('Race again');
});

test('keyboard: shoppers, the guide, the switches, and the tabs all work without a pointer', async ({ page }) => {
  await openDemo(page);
  await pickShopper(page, 'Sam');
  await expect(cards(page)).toHaveCount(6);
  await page.getByRole('button', { name: 'Jordan', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Jordan', exact: true })).toBeFocused();
  await guideButton(page, 'Turn the guardrails off').focus();
  await page.keyboard.press('Enter');
  await expect(card(page, 'on-sale')).toContainText('Citrus 510 Cartridge');
  const guardrails = page.getByRole('switch', { name: 'Guardrails' });
  await expect(guardrails).not.toBeChecked();
  await guardrails.focus();
  await page.keyboard.press('Space');
  await expect(guardrails).toBeChecked();
  await expect(cards(page)).toHaveCount(2);

  await page.getByRole('tab', { name: /Suggestions/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Menu' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Menu' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-menu')).toBeVisible();
});

for (const { name, width, height } of FRAMES) {
  test(`no sideways scroll, and the best moment in sight, in a frame for a ${name}`, async ({ page }) => {
    test.skip(!isDesktop(), 'sets its own sizes');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow(), 'Jordan').toBeLessThanOrEqual(0);
    await pickShopper(page, 'Sam');
    await expect(cards(page)).toHaveCount(6);
    expect(await overflow(), 'Sam').toBeLessThanOrEqual(0);
    await pickShopper(page, 'Jordan');
    await guideButton(page, 'Turn the guardrails off').click();
    await expect(card(page, 'on-sale')).toContainText('Citrus 510 Cartridge');
    await expect(card(page, 'on-sale').locator('.r-why')).toBeInViewport();
    expect(await overflow(), 'guardrails off').toBeLessThanOrEqual(0);
    await page.getByRole('tab', { name: 'Menu' }).click();
    await page.locator('[data-do="open-product"][data-id="car-citrus-510"]').click();
    expect(await overflow(), 'why not').toBeLessThanOrEqual(0);
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Close' })).toBeInViewport();
  });
}

test('no sideways scroll on the project page', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  const frameOverflow = (frame: FrameLocator) =>
    frame.locator('html').evaluate((html) => html.scrollWidth - html.clientWidth);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const frame = page.frameLocator('.demo-panel iframe:visible');
    await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');
    expect(await frameOverflow(frame), `demo at ${width}px`).toBeLessThanOrEqual(0);
  }
});

test('fingers get 44px on a phone', async ({ page }) => {
  test.skip(!isPhone(), 'phone sizes');
  await openDemo(page);
  const tooSmall = (scope: Locator) =>
    scope.locator('button:visible, [role="switch"]:visible').evaluateAll((controls) =>
      controls
        .map((control) => (control.matches('[role="switch"]') ? control.closest('label')! : control))
        .filter((control) => control.getBoundingClientRect().height < 44)
        .map((control) => `${control.textContent?.trim() || control.getAttribute('aria-label')} ${control.getBoundingClientRect().height}`),
    );
  expect(await tooSmall(page.locator('#demo'))).toEqual([]);
  await page.getByRole('tab', { name: 'Menu' }).click();
  await page.locator('[data-do="open-product"]').first().click();
  expect(await tooSmall(page.locator('#demo'))).toEqual([]);
});

test('reduced motion: a switch changes the board with nothing moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  await pickShopper(page, 'Jordan');
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole('switch', { name: 'Guardrails' }).click();
  await expect(card(page, 'on-sale')).toHaveClass(/is-changed/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('loading never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
});

test('the first load is small, and ready in under a second on fast 4G', async ({ page }) => {
  test.skip(!isDesktop(), 'weight does not depend on width');
  const { gzipBytes, files } = await demoWeight('dist', 'demos/recommendation-prototype/index.html');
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

test('without JavaScript, Jordan’s board still shows, with a line on what the demo needs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.no-script')).toContainText('you see Jordan’s board');
  await expect(cards(page)).toHaveCount(2);
  await context.close();
});

const hiddenFocus = (page: Page) => page.evaluate(() => {
  const active = document.activeElement!;
  const panel = document.querySelector('.r-panel')!;
  if (active === document.body || panel.contains(active)) return null;
  const { left, top, width, height } = active.getBoundingClientRect();
  return panel.contains(document.elementFromPoint(left + width / 2, top + height / 2)) ? active.outerHTML.slice(0, 90) : null;
});

for (const [width, height] of [[640, 720], [348, 675], [1038, 720]] as const) {
  test(`at ${width} px, the focus never goes behind the open details`, async ({ page }) => {
    test.skip(!isDesktop(), 'sets its own sizes');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    const opener = page.locator('[data-do="open-card"]').first();
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#panel-title')).toBeFocused();
    for (const key of ['Shift+Tab', 'Tab']) {
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press(key);
        expect(await hiddenFocus(page), `${key} ${i}`).toBeNull();
      }
    }
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await expect(page.locator('.r [inert]')).toHaveCount(0);
  });
}

test('a message that goes away leaves the focus where it is', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('tab', { name: /Menu/ }).click();
  await page.locator('.r-menu-row', { hasText: 'Out of stock' }).first().click();
  await page.locator('.r-panel').getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.locator('.r-toast--error')).toBeVisible();
  const close = page.locator('.r-panel').getByRole('button', { name: 'Close' });
  await close.focus();
  await expect(page.locator('.r-toast')).toHaveCount(0, { timeout: 5_000 });
  await expect(close).toBeFocused();
});
