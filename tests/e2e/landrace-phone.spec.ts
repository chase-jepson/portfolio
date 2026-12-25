import { expect, test, type Locator, type Page } from '@playwright/test';
import { selectCohort } from '../../src/demos/landrace/score/cohort';
import {
  BAR_PX, PICKER_TITLE, READY_MS, box, expectFastOn4G, h1, holdData, market, nameOf, only, openScanInHost, pickButton,
  recordAnnouncements, shiftTotal, waitReady, watchLayoutShift, type Scope,
} from './landrace-tools';

const DEMO = '/demos/landrace/phone/';
const NOTE = 'Open on a larger screen for the full demo.';
const CARDS = 6;
const SCAN_MS = 1500;
const WIDTHS = [278, 318, 348, 388, 320, 360, 390, 430];
const HEIGHTS = [480, 600, 675];

const position = (scope: Scope) => scope.getByTestId('card-position');
const scroller = (scope: Scope) => scope.getByTestId('card-scroller');
const cards = (scope: Scope) => scope.getByTestId('summary-card');
const next = (scope: Scope) => scope.getByTestId('next-card');
const previous = (scope: Scope) => scope.getByTestId('previous-card');
const isAt = (scope: Scope, n: number) => expect(position(scope)).toHaveText(`Card ${n} of ${CARDS}`);

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
});
test.afterEach(() => expect(problems).toEqual([]));

async function openDemo(page: Page): Promise<void> {
  await page.goto(DEMO);
  await waitReady(page);
}

async function openCards(page: Page, id: string): Promise<void> {
  await openDemo(page);
  await pickButton(page, id).tap();
  await isAt(page, 1);
}

const offCenter = (page: Page, n: number) =>
  cards(page).nth(n - 1).evaluate((card) => {
    const middle = (el: Element) => {
      const { left, width } = el.getBoundingClientRect();
      return left + width / 2;
    };
    return Math.round(Math.abs(middle(card) - middle(card.parentElement!)));
  });
const rests = (page: Page, n: number) => expect.poll(() => offCenter(page, n), `card ${n} in view`).toBeLessThanOrEqual(1);

async function swipe(page: Page, distance: number, at: Locator): Promise<void> {
  const { left, top, width, height } = await box(at);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.synthesizeScrollGesture', {
    x: Math.round(left + width / 2), y: Math.round(top + height / 2), xDistance: distance,
    speed: 1200, preventFling: false, gestureSourceType: 'touch',
  });
}

test('phone: pick a dispensary and see the summary cards', async ({ page }) => {
  only('phone');
  await openDemo(page);
  await expect(h1(page)).toHaveText(PICKER_TITLE);
  await expect(page.getByText('Invented dispensaries, with menus cut to 72 products or fewer. Simplified scoring.')).toBeVisible();
  await page.setViewportSize({ width: 348, height: 600 });
  await expect(pickButton(page, 'store-05')).toBeInViewport({ ratio: 1 });
  expect((await box(pickButton(page, 'store-05'))).bottom).toBeLessThanOrEqual((await box(page.getByText(NOTE))).top);
  await pickButton(page, 'store-01').tap();
  await isAt(page, 1);
  await expect(cards(page)).toHaveCount(CARDS);
  await expect(cards(page).first()).toContainText(nameOf('store-01'));
  await expect(cards(page).first()).toContainText('Rank 2 of 11');
  await expect(cards(page).nth(4).getByRole('heading')).toHaveText('Add tinctures: 6 of 10 nearby stores carry them');
});

test('the scan names the ten nearest stores and takes 1.5 s, and nothing jumps', async ({ page }) => {
  only('phone');
  await openDemo(page);
  await watchLayoutShift(page);
  await pickButton(page, 'store-01').tap();
  await expect(page.getByText('Reading 10 menus…')).toBeVisible();
  const startedAt = Date.now();
  const menus = page.getByTestId('scan-menu');
  await expect(menus).toHaveText(
    selectCohort(market, 'store-01').map((store) => new RegExp(`^${store.name}.*${store.scrape.totalProducts} products`)),
  );
  const title = await box(h1(page));
  await expect(cards(page).first()).toBeVisible();
  const tookMs = Date.now() - startedAt;
  expect(tookMs).toBeGreaterThan(SCAN_MS * 0.7);
  expect(tookMs).toBeLessThan(SCAN_MS * 1.7);
  const after = await box(h1(page));
  expect([after.left, after.top]).toEqual([title.left, title.top]);
  await page.waitForTimeout(300);
  expect(await shiftTotal(page)).toBe(0);
});

test('next button and swipe move between cards', async ({ page }) => {
  only('phone');
  await openCards(page, 'store-01');
  const scrollLeft = () => scroller(page).evaluate((el) => el.scrollLeft);
  const before = await scrollLeft();
  await next(page).tap();
  await isAt(page, 2);
  await expect.poll(scrollLeft).toBeGreaterThan(before);
  await rests(page, 2);
  await scroller(page).evaluate((el) => el.scrollBy({ left: el.clientWidth }));
  await isAt(page, 3);
  await previous(page).tap();
  await isAt(page, 2);
  await rests(page, 2);
});

test('a finger swipe moves exactly one card', async ({ page }) => {
  only('phone');
  await openCards(page, 'store-02');
  for (const [index, distance] of [-80, -180, -280].entries()) {
    await swipe(page, distance, scroller(page));
    await isAt(page, index + 2);
    await rests(page, index + 2);
  }
  await swipe(page, 220, scroller(page));
  await isAt(page, 3);
  await rests(page, 3);
});

test('fast taps on Next count, and both ends stop', async ({ page }) => {
  only('phone');
  await openCards(page, 'store-01');
  await expect(previous(page)).toHaveAttribute('aria-disabled', 'true');
  await previous(page).tap({ force: true });
  await page.waitForTimeout(300);
  await isAt(page, 1);
  for (let tap = 1; tap < CARDS; tap += 1) await next(page).tap();
  await isAt(page, CARDS);
  await rests(page, CARDS);
  await expect(next(page)).toHaveAttribute('aria-disabled', 'true');
  await next(page).tap({ force: true });
  await page.waitForTimeout(300);
  await isAt(page, CARDS);
});

test('long store name wraps inside the card at 390 px', async ({ page }) => {
  only('phone');
  await openCards(page, 'store-03');
  const name = cards(page).first().getByRole('heading', { level: 1 });
  await expect(name).toHaveText(nameOf('store-03'));
  const size = await name.evaluate((el) => ({
    overflow: el.scrollWidth - el.clientWidth,
    height: el.getBoundingClientRect().height,
    line: parseFloat(getComputedStyle(el).lineHeight),
  }));
  expect(size.overflow).toBeLessThanOrEqual(1);
  expect(size.height).toBeGreaterThan(size.line * 1.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('shows the larger-screen note', async ({ page }) => {
  only('phone');
  await page.setViewportSize({ width: 348, height: 480 });
  const note = page.getByText(NOTE);
  const release = await holdData(page, 'store-01');
  await openDemo(page);
  await expect(note, 'picker').toBeInViewport({ ratio: 1 });
  await pickButton(page, 'store-01').tap();
  await expect(page.getByTestId('scan')).toBeVisible();
  await expect(note, 'scan').toBeInViewport({ ratio: 1 });
  release();
  await isAt(page, 1);
  await expect(note, 'cards').toBeInViewport({ ratio: 1 });
});

test('every view fits every phone, with the buttons in reach and the text big enough', async ({ page }) => {
  only('phone');
  await page.clock.install();
  await openDemo(page);
  const check = async (view: string, more: (size: string) => Promise<void> = async () => {}) => {
    for (const width of WIDTHS) {
      for (const height of HEIGHTS) {
        const size = `${view} at ${width}x${height}`;
        await page.setViewportSize({ width, height });
        const found = await page.evaluate(() => {
          const seen = [...document.querySelectorAll<HTMLElement>('main *')].filter((el) => el.checkVisibility() && !el.closest('.sr-only'));
          const texts = seen.filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()));
          const words = (els: HTMLElement[]) => els.map((el) => el.textContent);
          const { scrollWidth, clientWidth } = document.documentElement;
          return {
            clientWidth,
            sideways: scrollWidth - clientWidth,
            smallText: words(texts.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12)),
            clipped: words(texts.filter((el) => getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1)),
            smallTargets: words(seen.filter((el) => el.matches('button') && (el.offsetHeight < 44 || el.offsetWidth < 44))),
          };
        });
        expect.soft(found, size).toEqual({ clientWidth: width, sideways: 0, smallText: [], clipped: [], smallTargets: [] });
        await more(size);
      }
    }
  };
  await check('picker');
  await pickButton(page, 'store-03').tap();
  await expect(page.getByTestId('scan-menu')).toHaveCount(10);
  await check('scan');
  await page.clock.runFor(SCAN_MS);
  await isAt(page, 1);
  await check('cards', async (size) => {
    await expect.soft(next(page), `Next, ${size}`).toBeInViewport({ ratio: 1 });
    await expect.soft(position(page), `position, ${size}`).toBeInViewport({ ratio: 1 });
    const edges = await Promise.all([previous(page), next(page), cards(page).first()].map(box));
    expect.soft([edges[0]!.left, edges[1]!.right], `button edges, ${size}`).toEqual([edges[2]!.left, edges[2]!.right]);
    const spilled = await cards(page).evaluateAll((els) =>
      els.filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
    );
    expect.soft(spilled, size).toEqual([]);
  });
});

test('with text at 200%, the note keeps both lines and Next stays on screen', async ({ page }) => {
  only('phone');
  await page.setViewportSize({ width: 390, height: 675 });
  for (const css of ['html { -webkit-text-size-adjust: 200%; text-size-adjust: 200%; }', 'html { font-size: 32px; }']) {
    await openDemo(page);
    await page.addStyleTag({ content: css });
    const checkView = async (view: string) => {
      const label = `${view}, ${css}`;
      const note = page.getByText(NOTE);
      const { sideways, noteCut } = await note.evaluate((el) => ({
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        noteCut: el.scrollHeight - el.clientHeight,
      }));
      expect.soft(sideways, `sideways: ${label}`).toBeLessThanOrEqual(0);
      expect.soft(noteCut, `note: ${label}`).toBeLessThanOrEqual(0);
      await expect.soft(note, label).toBeInViewport({ ratio: 1 });
    };
    await checkView('picker');
    await pickButton(page, 'store-03').tap();
    await isAt(page, 1);
    await checkView('cards');
    await expect.soft(next(page), css).toBeInViewport({ ratio: 1 });
    const noteTop = (await box(page.getByText(NOTE))).top;
    expect.soft((await box(next(page))).bottom, `Next above the note, ${css}`).toBeLessThanOrEqual(noteTop);
    await next(page).tap();
    await isAt(page, 2);
  }
});

test('every card shows its chart or its advice without scrolling, down to the smallest phone', async ({ page }) => {
  only('phone');
  const marks = [
    page.getByTestId('score-gauge-track'),
    page.getByRole('img', { name: 'Overall scores, best first' }).getByText('You', { exact: true }),
    cards(page).nth(2).getByText('Nearby median', { exact: true }),
    cards(page).nth(3).getByText('You', { exact: true }),
    cards(page).nth(4).getByText('What we found.'),
    cards(page).nth(5).getByText('Your rival', { exact: true }),
  ];
  for (const [width, height] of [[278, 480], [318, 512], [348, 600]] as const) {
    await page.setViewportSize({ width, height });
    await openCards(page, 'store-02');
    const controlsTop = (await box(next(page))).top;
    for (const [index, mark] of marks.entries()) {
      const { top } = await box(mark);
      expect.soft(top, `card ${index + 1} at ${width}x${height}`).toBeLessThan(controlsTop - 16);
    }
  }
});

test('on every store, both bars and the note about edit dates show above the buttons, down to the smallest phone', async ({ page }) => {
  only('phone');
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const { id } of market.stores.filter((store) => store.pickable)) {
    for (const [width, height] of [[278, 480], [318, 512], [348, 600], [348, 675], [388, 675]] as const) {
      const size = `${id} at ${width}x${height}`;
      await page.setViewportSize({ width, height });
      await openCards(page, id);
      const controlsTop = (await box(next(page))).top;
      for (const index of [2, 3, 5]) {
        const lastBar = cards(page).nth(index).locator('.card-bar').last();
        expect.soft((await box(lastBar)).bottom, `card ${index + 1}, ${size}`).toBeLessThanOrEqual(controlsTop);
      }
      for (const index of [2, 3, 4]) {
        const note = cards(page).nth(index).getByText('Edit dates are invented.');
        if (await note.count()) expect.soft((await box(note)).bottom, `note on card ${index + 1}, ${size}`).toBeLessThanOrEqual(controlsTop);
      }
    }
  }
});

test('a new card opens at its top, also when the last one was scrolled down', async ({ page }) => {
  only('phone');
  await page.setViewportSize({ width: 278, height: 480 });
  await openCards(page, 'store-02');
  const scrollY = () => page.evaluate(() => window.scrollY);
  expect(await scrollY()).toBe(BAR_PX);
  const scrollDown = async () => {
    await page.evaluate(() => window.scrollTo(0, 120));
    expect(await scrollY()).toBe(120);
  };
  await scrollDown();
  await next(page).tap();
  await rests(page, 2);
  await expect.poll(scrollY).toBe(BAR_PX);
  await scrollDown();
  await swipe(page, -180, scroller(page));
  await isAt(page, 3);
  await expect.poll(scrollY).toBe(BAR_PX);
  await rests(page, 3);
});

test('a scan makes two announcements, and the position is said once per card', async ({ page }) => {
  only('phone');
  await openDemo(page);
  const said = await recordAnnouncements(page);
  await pickButton(page, 'store-01').tap();
  await isAt(page, 1);
  expect(await said()).toEqual([`Scanning 10 menus near ${nameOf('store-01')}`, 'Summary ready']);
  await expect(position(page)).toHaveAttribute('role', 'status');
  await position(page).evaluate((el) => {
    const positions: string[] = [];
    Object.assign(window, { positions });
    new MutationObserver(() => positions.push(el.textContent ?? '')).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await next(page).tap();
  await rests(page, 2);
  await swipe(page, -220, scroller(page));
  await rests(page, 3);
  await isAt(page, 3);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { positions: string[] }).positions)).toEqual([
    `Card 2 of ${CARDS}`, `Card 3 of ${CARDS}`,
  ]);
});

test('every view has exactly one h1, and it names the view', async ({ page }) => {
  only('phone');
  await openDemo(page);
  const expectTitle = async (text: string) => {
    await expect(h1(page)).toHaveCount(1);
    await expect(h1(page)).toHaveText(text);
  };
  await expectTitle(PICKER_TITLE);
  await pickButton(page, 'store-03').tap();
  await expect(page.getByTestId('scan-menu')).toHaveCount(10);
  await expectTitle(nameOf('store-03'));
  await isAt(page, 1);
  await expectTitle(nameOf('store-03'));
  await page.getByTestId('change-store').tap();
  await expectTitle(PICKER_TITLE);
});

test('a failed load says so, and Try again recovers', async ({ page }) => {
  only('phone');
  await openDemo(page);
  await page.route('**/data/*.json', (route) => route.fulfill({ status: 503, body: '' }));
  await pickButton(page, 'store-02').tap();
  await expect(page.getByRole('alert')).toContainText('The menus for this store did not load.');
  await expect(h1(page)).toHaveCount(1);
  await expect(h1(page)).toHaveText(nameOf('store-02'));
  expect(problems.filter((text) => !text.includes('503'))).toEqual([]);
  problems = [];
  await page.unroute('**/data/*.json');
  await page.getByTestId('try-again').tap();
  await isAt(page, 1);
  await expect(cards(page).first()).toContainText(nameOf('store-02'));
});

test('changing the store mid-scan shows only the new store', async ({ page }) => {
  only('phone');
  const release = await holdData(page, 'store-01');
  await openDemo(page);
  await pickButton(page, 'store-01').tap();
  await expect(page.getByTestId('scan')).toBeVisible();
  await page.getByTestId('change-store').tap();
  await pickButton(page, 'store-02').tap();
  await expect(page.getByTestId('scan-menu')).toHaveCount(10);
  release();
  await isAt(page, 1);
  await page.waitForTimeout(SCAN_MS);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  await expect(h1(page)).toHaveText(nameOf('store-02'));
  await page.getByTestId('change-store').tap();
  await pickButton(page, 'store-04').tap();
  await expect(page.getByTestId('scan-menu')).toHaveCount(10);
  await page.getByTestId('change-store').tap();
  await page.waitForTimeout(SCAN_MS * 1.3);
  await expect(h1(page)).toHaveText(PICKER_TITLE);
});

test('keyboard: focus follows each step, and arrow keys move the cards', async ({ page }) => {
  only('phone');
  await openDemo(page);
  for (let press = 0; press < 3; press += 1) await page.keyboard.press('Tab');
  await expect(pickButton(page, 'store-01')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(h1(page)).toBeFocused();
  await isAt(page, 1);
  await expect(h1(page)).toBeFocused();
  await scroller(page).focus();
  await page.keyboard.press('ArrowRight');
  await isAt(page, 2);
  await rests(page, 2);
  await next(page).focus();
  await page.keyboard.press('Enter');
  await isAt(page, 3);
  await expect(next(page)).toBeFocused();
  await page.getByTestId('change-store').focus();
  await page.keyboard.press('Enter');
  await expect(h1(page)).toBeFocused();
  await expect(h1(page)).toHaveText(PICKER_TITLE);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('reduced motion shows cards immediately', async ({ page }) => {
    only('phone');
    await openDemo(page);
    await pickButton(page, 'store-01').tap();
    await expect(cards(page).first()).toBeVisible({ timeout: READY_MS });
    await next(page).tap();
    expect(await offCenter(page, 2)).toBeLessThanOrEqual(1);
    await isAt(page, 2);
  });
});

test('on the project page at 390 px, the bar leads to the phone version', async ({ page }) => {
  only('phone');
  const frame = await openScanInHost(page);
  expect(await frame.locator('html').evaluate(() => location.pathname)).toBe(DEMO);
  await pickButton(frame, 'store-01').tap();
  await isAt(frame, 1);
  const scrollY = await page.evaluate(() => window.scrollY);
  await next(frame).tap();
  await isAt(frame, 2);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  expect(await frame.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test('fast 4G: phone page ready in under 1 s', async ({ page }) => {
  only('desktop');
  await expectFastOn4G(page, DEMO);
});
