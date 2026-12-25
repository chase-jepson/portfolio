import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/work/sales-demo/';
const DEMO = '/demos/sales-demo/';
const SHOPPERS = ['friday', 'rewards', 'weight', 'delivery', 'social', 'medical', 'match', 'staff'];
const WIDTHS = [320, 360, 375, 390, 430, 620, 700, 768, 860, 960, 1004, 1024, 1100, 1440];
const frameWidth = (page: number) => (page <= 640 ? page - 42 : Math.min(page - 82, 1038));
const FRAME_HEIGHT = 600;
const MAX_GZIP_BYTES = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };

type Root = Page | FrameLocator;
const isDesktop = () => test.info().project.name === 'desktop';
const isPhone = () => test.info().project.name === 'phone';
const total = (root: Root) => root.locator('[data-total]');
const note = (root: Root) => root.locator('[data-note]');
const pick = (root: Root, who: string) => root.locator(`.shopper:has([value="${who}"])`).click();
const goTo = (root: Root, store: 'Ferry Lane' | 'Lookout Road') => root.locator('.store', { hasText: store }).click();
const twist = (root: Root) => root.locator('[data-twist]').click();
const standingPrices = (root: Root) =>
  root.locator('.receipt dd').evaluateAll((amounts) =>
    amounts
      .filter((amount) => amount.textContent !== '–' && !getComputedStyle(amount).textDecorationLine.includes('line-through'))
      .map((amount) => amount.closest('.row')!.textContent!.replace(/\s+/g, ' ').trim()),
  );
const markedRows = (root: Root) =>
  root.locator('.receipt .marked').evaluateAll((marked) =>
    marked.map((element) => {
      const name = (element as HTMLElement).dataset.row ?? element.textContent!.trim();
      return getComputedStyle(element).backgroundImage === 'none' ? `${name} (no marker)` : name;
    }),
  );

async function openDemo(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
  return errors;
}

const shownTotal = (root: Root) =>
  root.locator('.reels').evaluate((reels) => {
    const digits = [...reels.querySelectorAll<HTMLElement>('.reel:not(.off)')].map((reel) => {
      const middle = reel.getBoundingClientRect().top + reel.clientHeight / 2;
      return [...reel.querySelectorAll('i')].find((digit) => {
        const { top, bottom } = digit.getBoundingClientRect();
        return top <= middle && middle < bottom;
      })!.textContent;
    });
    return `$${digits.slice(0, -2).join('')}.${digits.slice(-2).join('')}`;
  });

test('one click changes the total, and nothing else moves', async ({ page }) => {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator('.demo-panel iframe:visible');
  await expect(demo.locator('#demo')).toHaveAttribute('data-ready', 'true');
  await expect(demo.getByText('Invented states and invented rules')).toBeVisible();
  await expect(total(demo)).toHaveText('$84.84');
  await expect.poll(() => shownTotal(demo)).toBe('$84.84');

  const rows = () => demo.locator('dl:not(.sums) .row').allInnerTexts();
  const place = async () => (await demo.locator('.total').boundingBox())!.y;
  const [before, placeBefore] = [await rows(), await place()];
  await goTo(demo, 'Lookout Road');
  await expect(total(demo)).toHaveText('$71.00');
  await expect.poll(() => shownTotal(demo)).toBe('$71.00');
  await expect(note(demo)).toContainText('$13.84 less');
  await expect(note(demo)).toContainText('In Elkmoor, the tax is already in the price.');
  await expect(note(demo)).toBeInViewport({ ratio: 1 });
  await expect(demo.locator('[data-foot]')).toHaveText('At Ferry Lane: $84.84');
  await expect(demo.locator('.marked')).toHaveCount(1);
  await expect(demo.locator('.marked')).toHaveAttribute('data-row', 'tax');
  expect(await rows()).toEqual(before);
  expect(await place()).toBe(placeBefore);
});

test('the original demo customers appear on the right receipts', async ({ page }) => {
  await openDemo(page);
  const names = [
    'Miles Calloway', 'Vivian Hargrove', 'Leonard Steele', 'Preston Campbell',
    'Chelsea Johnson', 'Vivian Hargrove', 'Michael Alexander', 'Roxy Monroe',
  ];
  const choices = page.locator('.shopper');
  await expect(choices).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await choices.nth(index).click();
    await expect(page.locator('.receipt h2')).toHaveText(name);
  }
  if (isPhone()) {
    await expect(choices.nth(1).locator('.compact')).toBeVisible();
    await expect(choices.nth(1).locator('.compact')).toHaveText('Points');
    await expect(choices.nth(5).locator('.compact')).toBeVisible();
    await expect(choices.nth(5).locator('.compact')).toHaveText('Card');
  }
});

test('every shopper has a surprise, and both states answer', async ({ page }) => {
  const errors = await openDemo(page);
  const surprises: [who: string, start: string, surprise: string, words: string][] = [
    ['friday', '$84.84', '$99.24', 'Flower Friday only runs on Fridays'],
    ['rewards', '$56.16', '$50.40', '100 of her 140 points'],
    ['social', '$40.20', '$25.50', 'With no pair'],
    ['match', '$59.67', '$63.18', 'He isn’t new.'],
    ['staff', '$55.50', '$64.00', 'The tote goes back to full price.'],
  ];
  for (const [who, start, surprise, words] of surprises) {
    await pick(page, who);
    await expect(total(page), who).toHaveText(start);
    const place = () => page.locator('.receipt').evaluate((receipt) => receipt.querySelector<HTMLElement>('.total')!.offsetTop);
    const before = await place();
    const buttonTop = () => page.locator('[data-twist]').evaluate((button) => button.getBoundingClientRect().top);
    const buttonBefore = await buttonTop();
    await twist(page);
    await expect(total(page), who).toHaveText(surprise);
    await expect(note(page), who).toContainText(words);
    if (who === 'friday') expect(await markedRows(page), 'what Saturday changed').toEqual(['Sat, Jan 16, 2027', 'subtotal', 'tax']);
    expect(await place(), `${who}: the total stays in its place`).toBe(before);
    if (!isPhone()) expect(await buttonTop(), `${who}: the button stays under the pointer`).toBe(buttonBefore);
    await twist(page);
    await expect(total(page), who).toHaveText(start);
  }

  const refusals: [who: string, act: () => Promise<void>, stamp: string, words: string][] = [
    ['weight', () => goTo(page, 'Ferry Lane'), 'Not sold here', 'only allows sealed packs'],
    ['medical', () => goTo(page, 'Ferry Lane'), 'Not sold here', 'no medical program'],
    ['medical', () => twist(page), 'Medical only', 'without a medical card'],
    ['delivery', () => goTo(page, 'Lookout Road'), 'No delivery', 'doesn’t allow delivery'],
    ['delivery', () => twist(page), 'Under $50', 'delivery needs $50'],
  ];
  for (const [who, act, stamp, words] of refusals) {
    await pick(page, who);
    await expect(page.locator('[data-stamp]')).toBeHidden();
    await act();
    await expect(page.locator('[data-stamp]'), who).toHaveText(stamp);
    await expect(page.locator('[data-amount]'), who).toBeHidden();
    await expect(note(page), who).toContainText(words);
    if (stamp !== 'Under $50') expect(await standingPrices(page), `${who}: ${stamp}`).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('Lenny’s scale: the seventh gram adds $0.90, and 14 g costs less than 13 g', async ({ page }) => {
  await openDemo(page);
  await pick(page, 'weight');
  const scale = page.getByLabel('On the scale');
  for (const [grams, amount] of [['7', '$45.90'], ['6', '$45.00'], ['13', '$83.70'], ['14', '$77.40'], ['1', '$9.90']]) {
    await scale.fill(grams!);
    await expect(total(page)).toHaveText(amount!);
    await expect.poll(() => shownTotal(page)).toBe(amount);
  }
  await expect(scale).toHaveAttribute('aria-valuetext', '1 gram');
});

test('receipt details follow a reward, then disappear on a blocked sale', async ({ page }) => {
  await openDemo(page);
  await pick(page, 'rewards');
  await twist(page);
  await page.locator('[data-details]').click();
  const receipt = page.getByRole('dialog');
  await expect(receipt).toContainText('Reward Dollars−$10.00');
  await expect(receipt).not.toContainText('Discount');
  await receipt.getByRole('button', { name: 'Close' }).click();
  await pick(page, 'delivery');
  await goTo(page, 'Lookout Road');
  await expect(page.locator('[data-details]')).toBeDisabled();
});

test('keyboard: arrows change the state and the shopper, and the button keeps the focus', async ({ page }) => {
  await openDemo(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('[value="friday"]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('[value="ferry-lane"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(total(page)).toHaveText('$71.00');
  await page.keyboard.press('Tab');
  const details = page.getByRole('button', { name: 'Total details' });
  await expect(details).toBeFocused();
  await page.keyboard.press('Enter');
  const receipt = page.getByRole('dialog', { name: 'Draft receipt' });
  await expect(receipt).toContainText('Original Price$83.00');
  await expect(receipt).toContainText('Discount−$12.00');
  await expect(receipt).toContainText('Taxes included');
  await expect(receipt).toContainText('Total$71.00');
  await page.keyboard.press('Escape');
  await expect(details).toBeFocused();
  await page.keyboard.press('Tab');
  const button = page.locator('[data-twist]');
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button).toHaveText('Go back to Friday');
  await expect(button).toBeFocused();
  await expect(page.locator('[data-announce]')).toHaveText(/^Total \$83\.00\. \$12\.00 more\. Flower Friday/);

  await page.locator('[value="friday"]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.receipt h2')).toHaveText('Vivian Hargrove');
  await expect(page.getByRole('radio', { name: /^Ferry Lane/ })).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await page.locator('[data-scale]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(total(page)).toHaveText('$45.00');
  await expect(page.locator('[data-scale]')).toBeFocused();
});

test('no sideways scroll, and no words run into a price, at any width', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  test.slow();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);

    await page.setViewportSize({ width: frameWidth(width), height: FRAME_HEIGHT });
    await openDemo(page);
    for (const who of SHOPPERS) {
      await pick(page, who);
      for (const store of ['Ferry Lane', 'Lookout Road'] as const) {
        await goTo(page, store);
        const problems = await page.evaluate(() => {
          const root = document.documentElement;
          const right = (element: Element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getBoundingClientRect().right;
          };
          const collisions = [...document.querySelectorAll('.row:not(.blank)')]
            .filter((row) => right(row.querySelector('dt')!) + 2 > row.querySelector('dd')!.getBoundingClientRect().left)
            .map((row) => row.textContent!.trim());
          const heading = document.querySelector('.receipt h2')!;
          const badge = heading.nextElementSibling!;
          const profile = badge.getBoundingClientRect();
          const header = heading.parentElement!.getBoundingClientRect();
          return [
            ...collisions,
            ...(root.scrollWidth > root.clientWidth ? [`${root.scrollWidth - root.clientWidth}px too wide`] : []),
            ...(right(heading) > profile.left ? ['the name runs into the profile'] : []),
            ...(right(badge) > header.right + 1 ? ['the profile spills out of the receipt'] : []),
          ];
        });
        expect(problems, `${who} at ${store}, page ${width}px`).toEqual([]);
      }
    }
  }
});

test('everything fits the frame on a computer, and the reason is in sight on a phone', async ({ page }) => {
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width: frameWidth(width), height: FRAME_HEIGHT });
  await openDemo(page);
  for (const who of SHOPPERS) {
    await pick(page, who);
    await goTo(page, 'Ferry Lane');
    await goTo(page, 'Lookout Road');
    const { bottom, scrollHeight } = await page.evaluate(() => ({
      bottom: document.querySelector('[data-note]')!.getBoundingClientRect().bottom + scrollY,
      scrollHeight: document.documentElement.scrollHeight,
    }));
    if (isPhone()) expect(bottom, `${who}: the end of the reason`).toBeLessThanOrEqual(FRAME_HEIGHT);
    else expect(scrollHeight, who).toBeLessThanOrEqual(FRAME_HEIGHT);
  }
});

test('on a phone, every button is in the frame, on one line', async ({ page }) => {
  test.skip(!isPhone(), 'phone frames');
  test.slow();
  for (const phone of [320, 360, 390]) {
    await page.setViewportSize({ width: frameWidth(phone), height: FRAME_HEIGHT });
    await openDemo(page);
    for (const who of SHOPPERS) {
      await pick(page, who);
      const totalTop = () => page.locator('.total').evaluate((element) => (element as HTMLElement).offsetTop);
      const before = await totalTop();
      for (const step of who === 'weight' ? ['picked'] : ['picked', 'surprised']) {
        if (step === 'surprised') await twist(page);
        const { bottom, lines } = await page.locator('[data-twist], [data-scale]').evaluate((control) => {
          const words = document.createRange();
          words.selectNodeContents(control);
          const tops = new Set([...words.getClientRects()].map(({ top }) => Math.round(top)));
          return { bottom: control.getBoundingClientRect().bottom + scrollY, lines: control.matches('button') ? tops.size : 1 };
        });
        const where = `${who}, ${step}, ${phone}px phone`;
        expect.soft(await totalTop(), `${where}: the total stays in place`).toBe(before);
        expect.soft(bottom, `${where}: the bottom of the button`).toBeLessThanOrEqual(FRAME_HEIGHT);
        expect.soft(lines, `${where}: lines`).toBe(1);
      }
    }
  }
});

test('reduced motion: nothing prints, rolls, or lands', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  const moving = await page.evaluate(() => {
    const click = (value: string) => document.querySelector<HTMLInputElement>(`[value="${value}"]`)!.click();
    const counts: number[] = [];
    for (const value of ['lookout-road', 'social', 'weight', 'ferry-lane']) {
      click(value);
      counts.push(document.getAnimations().length);
    }
    return counts;
  });
  expect(moving).toEqual([0, 0, 0, 0]);
  await expect(page.locator('[data-stamp]')).toHaveText('Not sold here');
});

test('fingers get 44px', async ({ page }) => {
  test.skip(!isPhone(), 'phone sizes');
  await openDemo(page);
  const tooSmall = () =>
    page.locator('.shopper, .store, [data-twist], [data-scale], [data-details]').evaluateAll((controls) =>
      controls.filter((control) => control.getBoundingClientRect().height < 44).map((control) => control.textContent!.trim()),
    );
  expect(await tooSmall()).toEqual([]);
  await pick(page, 'weight');
  expect(await tooSmall()).toEqual([]);
});

test('loading never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
});

test('the first load is small, and ready in under a second on fast 4G', async ({ page }) => {
  test.skip(!isDesktop(), 'weight does not depend on width');
  const { gzipBytes, files } = await demoWeight('dist', 'demos/sales-demo/index.html');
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

test('without JavaScript the first receipt still shows, with a line on what the demo does', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.no-script')).toContainText('This demo needs JavaScript.');
  expect(await shownTotal(page)).toBe('$84.84');
  await context.close();
});
