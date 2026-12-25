import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { CAPTIONS, WAVES } from '../../src/demos/catalog-rollout/data';
import { NARROW } from '../../src/demos/catalog-rollout/layout';
import { demoWeight } from './helpers/demo-weight';
import { AFTER_DOUBLE_PRESS_MS, DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/work/catalog-rollout/';
const DEMO = '/demos/catalog-rollout/';
const FRAME = 'iframe[title="Catalog rollout timeline"]';
const WIDTHS = [320, 390, 768, 1024, 1440];
const PHONE_WIDTHS = [320, 390];
const MAX_GZIP_BYTES = 90 * 1024;
const READY_LIMIT_MS = 1_000;
const TAP_SIZE = 44;
const FAST_4G = {
  offline: false,
  latency: 170,
  downloadThroughput: 9_000_000 / 8,
  uploadThroughput: 1_500_000 / 8,
};

type Root = Page | FrameLocator;
type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] };
const button = (root: Root, name: string) => root.getByRole('button', { name });
const question = (root: Root, name: string) => root.getByRole('heading', { name });
const slider = (root: Root) => root.getByRole('slider');
const result = (root: Root, words: string) => root.locator('.result').getByText(words, { exact: false });
const mode = (root: Root, name: string) => root.locator(`#rollout[data-mode="${name}"]`);

async function openDemo(page: Page) {
  await page.goto(DEMO);
  await page.waitForSelector('[data-ready="true"]');
}

async function goToOutage(root: Root) {
  await button(root, 'Run the rollout').click();
  await expect(mode(root, 'playing')).toBeVisible();
  await slider(root).fill('77');
  await expect(question(root, 'The cloud is down.')).toBeVisible();
}

test('the result shows before anything is pressed', async ({ page }) => {
  await openDemo(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('From one store in eight to nine in ten');
  const picture = page.locator('svg');
  for (const words of ['13%', 'April 2025', '90%', 'March 2026']) {
    await expect(picture.getByText(words, { exact: true })).toBeVisible();
  }
  await expect(page.locator('.note:visible')).toContainText('The line is drawn.');
  await expect(button(page, 'Run the rollout')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Skip to the result')).toBeInViewport({ ratio: 1 });
});

test('a full run on the project page: two questions, two answers, and the result', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator(FRAME);
  await button(demo, 'Run the rollout').click();

  await expect(question(demo, 'The cloud is down.')).toBeVisible({ timeout: 5_000 });
  await expect(demo.locator('[data-moved]')).toHaveText('Day 34 · 5 of 10 phases live');
  await expect(demo.locator('[data-stat]')).toHaveText('46%');
  await button(demo, 'Go ahead tonight').click();
  await expect(result(demo, 'prices and products that are a day old')).toBeVisible();
  await expect(result(demo, 'We told the stores that same afternoon')).toBeHidden();
  await button(demo, 'See what we did').click();
  await expect(demo.locator('.tag:visible').last()).toHaveText('What we did');
  await expect(result(demo, 'We told the stores that same afternoon')).toBeVisible();
  await button(demo, 'Keep going').click();

  await expect(question(demo, 'Stock counts are missing.')).toBeVisible();
  await button(demo, 'Bring back the old page, read-only').click();
  await expect(demo.getByText('Your call, and ours')).toBeVisible();
  await button(demo, 'Keep going').click();

  await expect(mode(demo, 'done')).toBeVisible({ timeout: 15_000 });
  await expect(demo.locator('.caption')).toContainText('152 switched on the date in the final schedule, which we revised after the outage.');
  await expect(button(demo, 'Run it again')).toBeVisible();
  await button(demo, 'Run it again').click();
  await expect(button(demo, 'Pause')).toBeVisible();
});

const squaresX = (root: Root, phase: number) =>
  root.locator('svg .row').nth(phase - 1).locator('.squares').evaluate((squares) => {
    return new DOMMatrix(getComputedStyle(squares).transform).e;
  });
const lineColor = (root: Root) => root.locator('svg .line').evaluate((line) => getComputedStyle(line).stroke);

test('the outage: the color leaves, each call leaves its mark, and the real one moves phase 6 to the night of phase 7', async ({
  page,
}) => {
  await openDemo(page);
  const color = await lineColor(page);
  await goToOutage(page);
  await expect.poll(() => lineColor(page)).toBe('rgb(133, 124, 112)');
  const [due, nextNight] = [await squaresX(page, 6), await squaresX(page, 7)];
  expect(nextNight - due, 'phase 6 is due before phase 7').toBeGreaterThan(10);

  await button(page, 'Go ahead tonight').click();
  await expect(page.locator('svg').getByText('day-old prices')).toBeVisible();
  await expect(page.locator('.tag:visible')).toHaveText('Your call · what I think would happen');
  await button(page, 'See what we did').click();
  await expect(page.locator('svg').getByText('day-old prices')).toBeHidden();
  await expect
    .poll(async () => Math.abs((await squaresX(page, 6)) - (await squaresX(page, 7))), 'both phases, one night')
    .toBeLessThan(0.5);
  await button(page, 'Keep going').click();
  await expect.poll(() => lineColor(page)).toBe(color);
});

test('the line climbs from 13% to 90%, and each number stands at its own end', async ({ page }) => {
  await openDemo(page);
  const { shares, startX, endX } = await page.locator('svg').evaluate((picture) => {
    const [zero, , full] = [...picture.querySelectorAll('.grid')].map((line) => Number(line.getAttribute('y1')));
    const spots = picture.querySelector('.line')!.getAttribute('d')!.match(/[\d.]+ [\d.]+/g)!;
    const heights = spots.map((spot) => Number(spot.split(' ')[1]));
    const [start, end] = [...picture.querySelectorAll('.end')].map((label) => label.getBoundingClientRect());
    return {
      shares: heights.map((y) => Math.round(((zero! - y) / (zero! - full!)) * 100)),
      startX: start!.left,
      endX: end!.right,
    };
  });
  expect(shares).toEqual([13, 24, 31, 42, 46, 65, 71, 74, 76, 82, 90]);
  expect(endX - startX).toBeGreaterThan(page.viewportSize()!.width * 0.7);
  await expect(page.locator('.end').first()).toContainText('13%');
  await expect(page.locator('.end').last()).toContainText('90%');
});

test('the honest parts stay true: three brackets, open dots where nothing was measured, shops that match the share', async ({
  page,
}) => {
  await openDemo(page);
  const picture = await page.locator('svg').evaluate((svg) => {
    const numbers = (path: Element) => path.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number);
    const band = svg.querySelector('.band')!;
    const bandLeft = Number(band.getAttribute('x'));
    return {
      dots: [...svg.querySelectorAll('circle.dot')].map((dot) => ({
        x: Number(dot.getAttribute('cx')),
        isOpen: dot.classList.contains('open'),
      })),
      bandLeft,
      bandRight: bandLeft + Number(band.getAttribute('width')),
      brackets: [...svg.querySelectorAll('.wave')].map((path) => [numbers(path)[0]!, numbers(path)[3]!]),
      names: [...svg.querySelectorAll('.wave-name')].map((name) => name.textContent),
      ends: [...svg.querySelectorAll('.end')].map((end) => ({
        share: parseInt(end.querySelector('.end-number')!.textContent!, 10),
        full: end.querySelectorAll('.shop.full').length,
        shops: end.querySelectorAll('.shop').length,
      })),
    };
  });
  const { dots, bandLeft, bandRight, brackets, names, ends } = picture;

  expect(dots.flatMap(({ isOpen }, i) => (isOpen ? [i] : []))).toEqual([1, 10]);

  const isNarrow = page.viewportSize()!.width < NARROW;
  expect(names).toEqual(WAVES.map((wave) => (isNarrow ? wave.short : wave.name)));
  expect(WAVES[1].name).toBe('My ten-phase rollout');
  expect(bandRight).toBeCloseTo(dots[7]!.x, 0);
  const ends3 = [
    [dots[0]!.x, bandLeft],
    [bandLeft, bandRight],
    [bandRight, dots[10]!.x],
  ];
  brackets.forEach(([from, to], i) => {
    expect(from, `bracket ${i + 1} starts`).toBeCloseTo(ends3[i]![0]! + 3, 0);
    expect(to, `bracket ${i + 1} ends`).toBeCloseTo(ends3[i]![1]! - 3, 0);
  });

  expect(ends.map(({ full, shops }) => [full, shops])).toEqual([
    [1, 8],
    [9, 10],
  ]);
  for (const { share, full, shops } of ends) expect(Math.abs((full / shops) * 100 - share)).toBeLessThan(1);
});

test('the whole story never shifts the layout', async ({ page }) => {
  test.setTimeout(60_000);
  await delayScripts(page);
  await openDemo(page);
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Shift[]) {
        const names = entry.sources?.map(({ node }) => (node as HTMLElement)?.className || node?.nodeName);
        if (!entry.hadRecentInput) seen.push(`${entry.value.toFixed(4)}: ${names}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await button(page, 'Run the rollout').click();
  await expect(question(page, 'The cloud is down.')).toBeVisible({ timeout: 13_000 });
  await button(page, 'Call it off, double up next week').click();
  await button(page, 'Keep going').click();
  await expect(question(page, 'Stock counts are missing.')).toBeVisible();
  await button(page, 'Bring back the old page, read-only').click();
  await button(page, 'Keep going').click();
  await expect(mode(page, 'done')).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
});

test('the demo doesn’t move when its script starts after the first paint', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
});

test('loading the project page with its demo never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect(page.frameLocator(FRAME).locator('[data-ready="true"]')).toBeVisible();
  expect(await layoutShift(page)).toBe(0);
});

test('the handle goes back freely, and cannot pass an open question', async ({ page }) => {
  await openDemo(page);
  await goToOutage(page);
  await expect(slider(page)).toBeDisabled();
  await button(page, 'Call it off, double up next week').click();
  await button(page, 'Keep going').click();
  await button(page, 'Pause').click();
  await slider(page).fill('8');
  await expect(page.locator('[data-moved]')).toHaveText('Day 8 · 2 of 10 phases live');
  await expect(page.locator('.caption')).toContainText('Phase 2 is live.');
  await slider(page).fill('77');
  await expect(question(page, 'Stock counts are missing.')).toBeVisible();
});

test('skip shows the result at once', async ({ page }) => {
  await openDemo(page);
  await button(page, 'Run the rollout').click();
  await button(page, 'Skip to the result').click();
  await expect(mode(page, 'done')).toBeVisible({ timeout: 4_000 });
  await expect(button(page, 'Run it again')).toBeFocused();
});

test('skip is there before the run, and shows the result', async ({ page }) => {
  await openDemo(page);
  await button(page, 'Skip to the result').click();
  await expect(mode(page, 'done')).toBeVisible();
  await expect(page.locator('.caption')).toContainText('154 single-store customers moved.');
  await expect(button(page, 'Skip to the result')).toBeHidden();
});

test('beside each question, the names of the stores never touch', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const demo = page.frameLocator(FRAME);
    await expect(demo.locator('[data-ready="true"]')).toBeVisible();
    const check = async (state: string) => {
      const chart = demo.locator('.chart');
      const glide = () =>
        chart.evaluate((each) => Math.abs(each.clientHeight - Number(each.querySelector('svg')!.getAttribute('height'))));
      await expect.poll(glide).toBeLessThan(0.5);
      const spacing = await chart.evaluate((each) => {
        const names = [...each.querySelectorAll('.row-name')].filter((name) => name.textContent);
        const tops = names.map((name) => Number(name.getAttribute('y')));
        const size = parseFloat(getComputedStyle(names[0]!).fontSize);
        return Math.min(...tops.slice(1).map((top, i) => top - tops[i]!)) / size;
      });
      expect.soft(spacing, `${state} at ${width}px`).toBeGreaterThan(1.2);
    };
    await goToOutage(demo);
    await check('the first question');
    await button(demo, 'Call it off, double up next week').click();
    await button(demo, 'Keep going').click();
    await expect(question(demo, 'Stock counts are missing.')).toBeVisible();
    await button(demo, 'Bring back the old page, read-only').click();
    await check('the second answer');
  }
});

test('everything works from the keyboard', async ({ page }) => {
  await openDemo(page);
  await slider(page).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-readout]')).toHaveText('February 4, 2026: 82%');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'February 4, 2026: 82%');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-readout]')).toBeHidden();
  await expect(button(page, 'Skip to the result')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Run the rollout')).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(mode(page, 'playing')).toBeVisible();
  await slider(page).focus();
  await page.keyboard.press('Home');
  await expect(mode(page, 'paused')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^Saturday, August 30\./);
  await page.keyboard.press('End');

  await expect(question(page, 'The cloud is down.')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Go ahead tonight')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText(/^Your call · what I think would happen: Go ahead tonight\./);
  await button(page, 'See what we did').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText(/^What we did: Call it off/);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Pause')).toBeFocused();
});

for (const kind of DOUBLE_PRESSES) {
  test(`a double press starts the rollout and doesn’t pause it (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await openDemo(page);
    await doublePress(button(page, 'Run the rollout'), kind);
    await expect(mode(page, 'playing')).toBeVisible();
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await button(page, 'Pause').click();
    await expect(mode(page, 'paused')).toBeVisible();
  });

  test(`a double press on “See what we did” keeps both answers on the screen (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await openDemo(page);
    await goToOutage(page);
    await button(page, 'Go ahead tonight').click();
    await doublePress(button(page, 'See what we did'), kind);
    await expect(page.getByRole('status')).toHaveText(/^What we did: Call it off/);
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await expect(question(page, 'The cloud is down.')).toBeVisible();
    await button(page, 'Keep going').click();
    await expect(question(page, 'The cloud is down.')).toBeHidden();
  });
}

test('two fast presses of Enter both count: the rollout starts, then pauses', async ({ page }) => {
  await openDemo(page);
  await button(page, 'Run the rollout').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(mode(page, 'paused')).toBeVisible();
  await expect(button(page, 'Keep going')).toBeFocused();
});

test('with less motion, each press shows the next moment, and nothing runs by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  await button(page, 'Run the rollout').click();
  await expect(page.locator('.caption')).toContainText('Phase 5 is live.');
  const before = await page.locator('svg').innerHTML();
  await page.waitForTimeout(400);
  expect(await page.locator('svg').innerHTML()).toBe(before);
  await button(page, 'Next step').click();
  await expect(question(page, 'The cloud is down.')).toBeVisible();
  await button(page, 'Call it off, double up next week').click();
  await button(page, 'Keep going').click();
  await button(page, 'Next step').click();
  await button(page, 'Bring back the old page, read-only').click();
  await button(page, 'Keep going').click();
  for (let i = 0; i < 4; i += 1) await button(page, 'Next step').click();
  await expect(button(page, 'Run it again')).toBeVisible();
});

test('nothing is cut off or scrolls sideways, at any width, in any state', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  test.setTimeout(120_000);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const demo = page.frameLocator(FRAME);
    await expect(demo.locator('[data-ready="true"]')).toBeVisible();
    const check = async (state: string) => {
      const label = `${state} at ${width}px`;
      const settled = () =>
        demo.locator('.chart').evaluate((chart) => {
          return Math.abs(chart.clientHeight - Number(chart.querySelector('svg')!.getAttribute('height')));
        });
      await expect.poll(settled, { message: `the chart settles, ${label}` }).toBeLessThan(1);
      const outer = await page.evaluate(() => document.documentElement.scrollWidth);
      expect.soft(outer, `page, ${label}`).toBeLessThanOrEqual(width);
      const inner = await demo.locator('html').evaluate((html) => {
        const labels = 'h1, h2, p, button, small, .legend, svg :is(.rows-head, .row-name, .end, .mark-name)';
        const shown = [...html.querySelectorAll<HTMLElement>(labels)].filter(
          (each) =>
            !each.closest('.sr-only, noscript') &&
            each.textContent?.trim() &&
            each.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
        );
        const outside = shown.filter((each) => {
          const box = each.getBoundingClientRect();
          return box.left < 0 || box.right > html.clientWidth || box.bottom > html.clientHeight + 0.5;
        });
        const lines = (each: Element): DOMRect[] => {
          if (each instanceof SVGElement) {
            const box = each.getBoundingClientRect();
            return [new DOMRect(box.x, box.y + box.height * 0.2, box.width, box.height * 0.6)];
          }
          const range = document.createRange();
          range.selectNodeContents(each);
          return [...range.getClientRects()].filter((line) => line.width > 0 && line.height > 0);
        };
        const meets = (one: DOMRect, two: DOMRect) =>
          Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1 &&
          Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1;
        const leaves = shown.filter((each) => !each.querySelector('p, button, small'));
        const covered = leaves.flatMap((a, i) =>
          leaves
            .slice(i + 1)
            .filter((b) => !(a instanceof SVGElement && b instanceof SVGElement))
            .filter((b) => !a.contains(b) && !b.contains(a))
            .filter((b) => lines(a).some((one) => lines(b).some((two) => meets(one, two))))
            .map((b) => `"${a.textContent?.trim()}" and "${b.textContent?.trim()}"`),
        );
        return {
          sideways: html.scrollWidth - html.clientWidth,
          down: html.scrollHeight - html.clientHeight,
          outside: outside.map((each) => each.textContent?.trim()),
          covered,
        };
      });
      expect.soft(inner, label).toEqual({ sideways: 0, down: 0, outside: [], covered: [] });
    };
    await check('the year');
    await goToOutage(demo);
    await check('the first question');
    await button(demo, 'Go ahead tonight').click();
    await check('another call');
    await button(demo, 'See what we did').click();
    await check('the real call');
    await button(demo, 'Keep going').click();
    await check('running');
    await expect(question(demo, 'Stock counts are missing.')).toBeVisible();
    await check('the second question');
    await button(demo, 'Bring back the old page, read-only').click();
    await check('the second answer');
    await button(demo, 'Keep going').click();
    await button(demo, 'Pause').click();
    for (const { day, title } of CAPTIONS) {
      await slider(demo).fill(String(day));
      await expect(demo.locator('.caption')).toContainText(title);
      await check(`"${title}"`);
    }
    await button(demo, 'Skip to the result').click();
    await expect(mode(demo, 'done')).toBeVisible();
    await check('the result');
  }
});

test('on a phone, the number stands above the chart in every state of the run', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'about phones');
  test.setTimeout(60_000);
  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(PAGE);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const demo = page.frameLocator(FRAME);
    await expect(demo.locator('[data-ready="true"]')).toBeVisible();
    const check = async (state: string) => {
      await expect(demo.locator('.stat')).toBeVisible();
      const gap = await demo.locator('.chart').evaluate((chart) => {
        const stat = chart.querySelector('.stat')!.getBoundingClientRect();
        return chart.querySelector('svg')!.getBoundingClientRect().top - stat.bottom;
      });
      expect.soft(gap, `space between the number and the chart, ${state} at ${width}px`).toBeGreaterThanOrEqual(0);
    };
    await goToOutage(demo);
    await check('the first question');
    await button(demo, 'Go ahead tonight').click();
    await check('another call');
    await button(demo, 'See what we did').click();
    await check('the real call');
    await button(demo, 'Keep going').click();
    await expect(question(demo, 'Stock counts are missing.')).toBeVisible();
    await check('the second question');
    await button(demo, 'Bring back the old page, read-only').click();
    await check('the second answer');
    await button(demo, 'Keep going').click();
    await button(demo, 'Pause').click();
    for (const { day, title } of CAPTIONS.filter((caption) => caption.day >= 0)) {
      await slider(demo).fill(String(day));
      await expect(demo.locator('.caption')).toContainText(title);
      await check(`"${title}"`);
    }
  }
});

test('every control is large enough for a thumb', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'about touch');
  await openDemo(page);
  const sizes = async () => {
    for (const control of await page.locator('button:visible, input:visible').all()) {
      const box = (await control.boundingBox())!;
      expect(box.height, (await control.textContent()) || 'slider').toBeGreaterThanOrEqual(TAP_SIZE);
    }
  };
  await sizes();
  await goToOutage(page);
  await sizes();
  await button(page, 'Wait until 10 pm, then decide').click();
  await sizes();
  await expect(button(page, 'Go ahead tonight')).toBeHidden();
  await button(page, 'Wait until 10 pm, then decide').click();
  await expect(button(page, 'Go ahead tonight')).toBeVisible();
});

test('without JavaScript the numbers are still there', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('noscript p')).toBeVisible();
  await expect(page.locator('noscript p')).toContainText('13% of active stores used the new Catalog in April 2025');
  await context.close();
});

test.describe('speed', () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== 'desktop', 'the same page on every device');
  });

  test('the first load is small', async () => {
    const { gzipBytes, files } = await demoWeight('dist', 'demos/catalog-rollout/index.html');
    expect(files.some((file) => file.endsWith('.js'))).toBe(true);
    expect(gzipBytes).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  });

  test('the demo is one script', async () => {
    const { files } = await demoWeight('dist', 'demos/catalog-rollout/index.html');
    expect(files.filter((file) => file.endsWith('.js'))).toHaveLength(1);
  });

  test('the demo is ready in under a second on fast 4G', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', FAST_4G);
    await page.addInitScript(() => {
      new MutationObserver((_list, observer) => {
        if (!document.querySelector('[data-ready="true"]')) return;
        Object.assign(window, { readyAt: performance.now() });
        observer.disconnect();
      }).observe(document, { attributes: true, childList: true, subtree: true });
    });
    await openDemo(page);
    expect(await page.evaluate(() => (window as unknown as { readyAt: number }).readyAt)).toBeLessThan(READY_LIMIT_MS);
  });
});
