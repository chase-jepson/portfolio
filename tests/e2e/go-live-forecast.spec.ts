import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { watchPage, type Problems } from './helpers/use-ai-shared';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/go-live-forecast/';
const PROJECT = '/work/go-live-forecast/';
const TABS = ['The forecast', 'Close the gap', 'What happened', 'Why two types'];
const FRAMES = [
  { width: 278, height: 480 },
  { width: 348, height: 675 },
  { width: 686, height: 760 },
  { width: 942, height: 614 },
  { width: 1038, height: 720 },
];
const PHONE_MAX = 640;
const MIN_TAP_PX = 44;
const MAX_FIRST_LOAD = 90 * 1024;
const FAST_4G = { offline: false, downloadThroughput: 1_179_648, uploadThroughput: 196_608, latency: 170 };
const READY_MS = 1000;

const isPhone = (page: Page) => page.viewportSize()!.width < PHONE_MAX;
type Root = Page | FrameLocator;
const tab = (root: Root, name: string) => root.getByRole('tab', { name });
const slider = (root: Root, name: string) => root.getByRole('slider', { name });
const sentence = (root: Root) => root.locator('#sentence');
const lineOf = (root: Root, name: string) => root.locator(`#forecast-plot [data-line="${name}"]`);

const endsOf = (line: Locator) =>
  line.evaluate((element) => {
    const path = element as unknown as SVGPathElement;
    const toScreen = path.getScreenCTM()!;
    const [start, end] = [0, path.getTotalLength()].map((at) => path.getPointAtLength(at).matrixTransform(toScreen));
    return { start: { x: start!.x, y: start!.y }, end: { x: end!.x, y: end!.y } };
  });

let problems: Problems;
test.beforeEach(({ page }) => {
  problems = watchPage(page);
});
test.afterEach(() => {
  expect(problems.errors).toEqual([]);
});

async function openDemo(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
}

async function dragDot(page: Page, root: Root, right: number, up: number) {
  const plot = (await root.locator('#line-plot').boundingBox())!;
  const dot = (await root.locator('#dot').boundingBox())!;
  const start = { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + (plot.width * right) / 2, start.y - (plot.height * up) / 2, { steps: 4 });
  await page.mouse.move(start.x + plot.width * right, start.y - plot.height * up, { steps: 4 });
  await page.mouse.up();
}

test('the story works from start to end inside the project page', async ({ page }) => {
  await page.goto(PROJECT);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator('.demo-panel iframe:visible');
  await expect(demo.locator('#demo')).toHaveAttribute('data-ready', 'true');
  await expect(demo.getByRole('heading', { name: 'Year-end launch forecast' })).toBeVisible();
  await expect(demo.locator('#forecast-plot').getByText('54.3 short')).toBeVisible();

  await demo.getByRole('button', { name: 'Close the gap' }).click();
  await expect(sentence(demo)).toHaveText('Sign nothing more: the year ends at 45.7, still 54.3 short.');
  await expect(lineOf(demo, 'mix')).toHaveCount(0);

  await demo.locator('#line-plot').scrollIntoViewIfNeeded();
  await dragDot(page, demo, 0.5, 0.5);
  await expect(sentence(demo)).toHaveText(/^Sign \d+ new and \d+ existing shops: the forecast reaches the goal\.$/);
  await expect(lineOf(demo, 'mix')).toHaveCount(1);
  await expect(demo.locator('#forecast-plot .added.strong')).toHaveText(/^100(\.\d)?$/);
  await expect(demo.locator('#forecast-plot .gap')).toHaveCount(0);
  const [rust, goal, forecast] = await Promise.all(['mix', 'goal', 'forecast'].map((name) => endsOf(lineOf(demo, name))));
  expect(rust!.end.x).toBeCloseTo(goal!.end.x, 0);
  expect(rust!.end.y - goal!.end.y).toBeLessThanOrEqual(0.5);
  expect(goal!.end.y - rust!.end.y).toBeLessThan(4);
  expect(forecast!.end.y - rust!.end.y).toBeGreaterThan(40);

  await demo.getByRole('button', { name: 'Show what happened' }).click();
  await expect(demo.getByRole('heading', { name: 'In this example, the year ended at 94, not 45.7' })).toBeVisible();
  await expect(demo.locator('#forecast-plot .added.strong')).toHaveText('94');
  await expect(lineOf(demo, 'mix')).toHaveCount(0);

  await demo.getByRole('button', { name: 'One more split' }).click();
  await demo.getByRole('button', { name: 'Split by type of shop' }).click();
  await expect(demo.locator('#speed-chart').getByText('New +18%')).toBeVisible();
  await expect(demo.locator('#speed-chart').getByText('Existing −30%')).toBeVisible();
  await expect(demo.locator('#data-note')).toHaveText('Every number here is invented. The method is real.');
});

test.describe('on its own page', () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page);
  });

  test('dragging the dot from the first step opens the second one', async ({ page }) => {
    test.skip(isPhone(page), 'a phone shows the dot from step 2 on');
    await expect(page.getByText('Drag me')).toBeVisible();
    await dragDot(page, page, 0.15, 0.1);
    await expect(tab(page, 'Close the gap')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Drag me')).toBeHidden();
    await expect(sentence(page)).toHaveText(/still \d+\.\d short\.$/);
  });

  test('the dot sits on both ends of the green line when one type closes the gap alone', async ({ page }) => {
    await tab(page, 'Close the gap').click();
    await page.locator('#line-plot').scrollIntoViewIfNeeded();
    const line = await endsOf(page.locator('#line-plot [data-line="break-even"]'));
    for (const [name, end] of [['76 existing', line.start], ['141 new', line.end]] as const) {
      await page.getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(`Sign ${name} shops: the forecast reaches the goal.`);
      const dot = (await page.locator('#dot').boundingBox())!;
      expect(Math.abs(dot.x + dot.width / 2 - end.x), `${name}, sideways`).toBeLessThan(3);
      expect(Math.abs(dot.y + dot.height / 2 - end.y), `${name}, up`).toBeLessThan(3);
    }
  });

  test("the visitor's mix waits while they look at another step", async ({ page }) => {
    const mine = 'Sign 60 new and 20 existing shops: the year ends at 83.2, still 16.8 short.';
    await tab(page, 'Close the gap').click();
    await slider(page, 'New shops').fill('60');
    await slider(page, 'Existing shops').fill('20');
    await expect(sentence(page)).toHaveText(mine);
    for (const name of ['The forecast', 'What happened', 'Why two types']) {
      await tab(page, name).click();
      await expect(lineOf(page, 'mix'), name).toHaveCount(0);
      await tab(page, 'Close the gap').click();
      await expect(sentence(page), name).toHaveText(mine);
      await expect(lineOf(page, 'mix'), name).toHaveCount(1);
    }
    await page.getByRole('button', { name: '76 existing' }).click();
    await tab(page, 'The forecast').click();
    await tab(page, 'Close the gap').click();
    await expect(sentence(page)).toHaveText('Sign 76 existing shops: the forecast reaches the goal.');
  });

  test('the dot stays under the pointer until the line stops it', async ({ page }) => {
    await tab(page, 'Close the gap').click();
    await page.locator('#line-plot').scrollIntoViewIfNeeded();
    const center = async () => {
      const box = (await page.locator('#dot').boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const [start, plot] = [await center(), (await page.locator('#line-plot').boundingBox())!];
    await dragDot(page, page, 0.2, 0.1);
    const below = await center();
    expect(Math.abs(below.x - (start.x + plot.width * 0.2))).toBeLessThan(3);
    expect(Math.abs(below.y - (start.y - plot.height * 0.1))).toBeLessThan(3);
  });

  test('a click on the grid moves the dot there', async ({ page }) => {
    await tab(page, 'Close the gap').click();
    const plot = page.locator('#line-plot');
    const box = (await plot.boundingBox())!;
    await plot.click({ position: { x: box.width * 0.3, y: box.height * 0.6 } });
    await expect(sentence(page)).toHaveText(/^Sign \d+ new and \d+ existing shops: the year ends at/);
  });

  test('a tap on "Drag me" shows what a drag does', async ({ page }) => {
    await tab(page, 'Close the gap').click();
    await page.getByText('Drag me').click();
    await expect(sentence(page)).toHaveText('Sign 50 new and 49 existing shops: the forecast reaches the goal.');
  });

  test('the ready-made mixes reach the goal, and Start over goes back', async ({ page }) => {
    await tab(page, 'Close the gap').click();
    for (const [name, text] of [
      ['141 new', 'Sign 141 new shops: the forecast reaches the goal.'],
      ['Half and half', 'Sign 50 new and 49 existing shops: the forecast reaches the goal.'],
      ['76 existing', 'Sign 76 existing shops: the forecast reaches the goal.'],
      ['Start over', 'Sign nothing more: the year ends at 45.7, still 54.3 short.'],
    ] as const) {
      await page.getByRole('button', { name, exact: true }).click();
      await expect(sentence(page)).toHaveText(text);
      await expect(page.getByRole('status')).toHaveText(text);
    }
  });

  test('a keyboard can do all of it', async ({ page }) => {
    await tab(page, 'The forecast').focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'Close the gap')).toBeFocused();
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await slider(page, 'Existing shops').focus();
    await page.keyboard.press('End');
    await expect(sentence(page)).toHaveText('Sign 76 existing shops: the forecast reaches the goal.');
    await slider(page, 'New shops').focus();
    for (let press = 0; press < 10; press += 1) await page.keyboard.press('ArrowRight');
    await expect(sentence(page)).toHaveText('Sign 10 new and 71 existing shops: the forecast reaches the goal.');
    await expect(slider(page, 'Existing shops')).toHaveValue('71');
    await tab(page, 'Close the gap').focus();
    await page.keyboard.press('End');
    await expect(tab(page, 'Why two types')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'The forecast')).toBeFocused();
  });

  test('a legend name grays the other lines, and a second click brings them back', async ({ page }) => {
    const stroke = (name: string) => lineOf(page, name).getAttribute('stroke');
    const projected = page.getByRole('button', { name: 'Promised', exact: true });
    await projected.click();
    await expect(projected).toHaveAttribute('aria-pressed', 'true');
    expect(await stroke('projected')).toBe('#a882c3');
    for (const name of ['actual', 'goal', 'forecast']) expect(await stroke(name), name).toBe('#e4e5e5');
    await projected.click();
    expect(await stroke('goal')).toBe('#4398d2');
  });

  test('the zoom buttons close in on the cliff of June 1', async ({ page }) => {
    test.skip(isPhone(page), 'a phone has no room for them');
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.locator('#forecast-plot .grid')).toContainText('Jun 1');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect(page.locator('#forecast-plot .grid')).not.toContainText('Jun 1');
  });

  test('pointing at a day reads every line', async ({ page }) => {
    const plot = (await page.locator('#forecast-plot').boundingBox())!;
    const point = [plot.x + plot.width * 0.7, plot.y + plot.height * 0.5] as const;
    if (isPhone(page)) await page.touchscreen.tap(...point);
    else await page.mouse.move(...point);
    const tip = page.locator('#tip');
    await expect(tip).toContainText(/^[A-Z][a-z]{2} \d+, 2030/);
    await expect(tip.locator('span')).toHaveText([/^Forecast\d/, /^Goal\d/, /^Promised\d/]);
    await expect(tip).toBeInViewport({ ratio: 1 });
  });

  test('keyboard: at the end of the zoom, the other zoom button takes the focus', async ({ page }) => {
    test.skip(isPhone(page), 'a phone has no room for them');
    const [zoomIn, zoomOut] = ['Zoom in', 'Zoom out'].map((name) => page.getByRole('button', { name }));
    await zoomIn!.focus();
    await page.keyboard.press('Enter');
    await expect(zoomIn!).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(zoomIn!).toBeDisabled();
    await expect(zoomOut!).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(zoomOut!).toBeDisabled();
    await expect(zoomIn!).toBeFocused();
  });

  test('the keyboard reads any day, and Escape closes the box', async ({ page }) => {
    const day = page.getByRole('slider', { name: 'Day on the chart' });
    const tip = page.locator('#tip');
    await page.getByRole('button', { name: 'Actual' }).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(day).toBeFocused();
    await expect(tip).toContainText('May 20, 2030');
    const box = await tip.boundingBox();
    await page.keyboard.press('ArrowRight');
    await expect(tip).toContainText('May 21, 2030');
    await expect(day).toHaveAttribute('aria-valuetext', /^May 21, 2030\. Forecast [\d.]+, Goal/);
    await page.keyboard.press('End');
    await expect(tip).toContainText('Dec 31, 2030');
    await expect(tip).toContainText('Forecast45.7');
    expect((await tip.boundingBox())!.x, 'the box stays where it is').toBe(box!.x);
    await expect(page.locator('#day-mark')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await expect(day).toBeFocused();
  });

  test('the box stays while the mouse is on it, and Escape closes it', async ({ page }) => {
    test.skip(isPhone(page), 'a phone has no mouse');
    const plot = (await page.locator('#forecast-plot').boundingBox())!;
    const tip = page.locator('#tip');
    await page.mouse.move(plot.x + plot.width * 0.7, plot.y + plot.height * 0.5);
    await expect(tip).toBeVisible();
    const box = (await tip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
    await expect(tip).toBeVisible();
    expect((await tip.boundingBox())!.x).toBe(box.x);
    const words = await tip.textContent();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2, { steps: 4 });
    expect(await tip.textContent(), 'it holds the day while you read it').toBe(words);
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
  });

  test('the charts speak plainly, and Domo’s own words come back without my additions', async ({ page }) => {
    const words = page.locator('.card h2 span:visible, .legend button span:visible');
    await expect(words).toHaveText(['Year-end launch forecast', 'Actual', 'Forecast', 'Goal', 'Promised', 'Break-even line'].slice(0, isPhone(page) ? 5 : 6));
    await page.getByLabel('Show what I added for this site').uncheck();
    await expect(words.nth(2)).toHaveText('forecast_projections');
    if (!isPhone(page)) await expect(words.last()).toHaveText('Cases Slug Linear');
  });

  test('one switch hides everything that the original did not have', async ({ page }) => {
    const additions = page.locator('.gloss, .added, #line-plot .notes, #dot');
    const shown = async () => {
      const all = await additions.all();
      return (await Promise.all(all.map((element) => element.isVisible()))).filter(Boolean).length;
    };
    expect(await shown()).toBeGreaterThan(0);
    await page.getByLabel('Show what I added for this site').uncheck();
    expect(await shown()).toBe(0);
    await expect(lineOf(page, 'forecast')).toBeVisible();
    await tab(page, 'What happened').click();
    await expect(page.getByLabel('Show what I added for this site')).toBeChecked();
  });
});

const cutOff = (panel: Locator) =>
  panel.evaluate((element) => {
    const { bottom } = element.parentElement!.getBoundingClientRect();
    return [...element.querySelectorAll('p, button, figure, label, svg, li')]
      .filter((child) => {
        const box = child.getBoundingClientRect();
        return box.width > 0 && (box.bottom > bottom + 1 || box.right > document.documentElement.clientWidth + 1);
      })
      .map((child) => `${child.tagName} ${child.textContent?.trim().slice(0, 30)}`);
  });

test('nothing scrolls sideways or gets cut off, at every width and in every step', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const size of [...FRAMES, { width: 640, height: 760 }, { width: 860, height: 600 }]) {
    await page.setViewportSize(size);
    await openDemo(page);
    for (const name of TABS) {
      const where = `${name} at ${size.width}px`;
      await tab(page, name).click();
      const [content, room] = await page.evaluate(() => {
        const root = document.documentElement;
        return [root.scrollWidth, root.clientWidth];
      });
      expect(content, where).toBeLessThanOrEqual(room!);
      expect(await cutOff(page.getByRole('tabpanel')), where).toEqual([]);
    }
  }
});

test('on a phone, the dot, the sentence, and both sliders fit in the frame together', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only');
  await page.setViewportSize(FRAMES[1]!);
  await openDemo(page);
  await tab(page, 'Close the gap').click();
  for (const part of ['#forecast-plot', '#dot', '#sentence', '#new-shops', '#existing-shops']) {
    await expect(page.locator(part), part).toBeInViewport({ ratio: part === '#dot' ? 0.9 : 1 });
  }
});

test('on a phone, the button that splits the line is in view together with the chart', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only');
  for (const size of FRAMES.slice(0, 2)) {
    await page.setViewportSize(size);
    await openDemo(page);
    await tab(page, 'Why two types').click();
    const button = page.getByRole('button', { name: 'Split by type of shop' });
    await button.scrollIntoViewIfNeeded();
    await expect(page.locator('#speed-chart'), `${size.width}px`).toBeInViewport({ ratio: 1 });
    await button.click();
    await expect(page.locator('#speed-chart').getByText('Existing −30%'), `${size.width}px`).toBeInViewport({ ratio: 0.99 });
  }
});

for (const size of FRAMES.slice(0, 2)) {
  test(`everything to tap on a phone is big enough at ${size.width}×${size.height}`, async ({ page }) => {
    test.skip(!isPhone(page), 'phone only');
    await page.setViewportSize(size);
    await openDemo(page);
    for (const name of TABS) {
      await tab(page, name).click();
      const label = page.locator('footer label:has(#notes)');
      await expect(label).toBeVisible();
      const box = await label.boundingBox();
      expect.soft(box!.height, name).toBeGreaterThanOrEqual(MIN_TAP_PX);
      expect.soft(box!.width, name).toBeGreaterThanOrEqual(MIN_TAP_PX);
      const small = await page.locator('button:visible, input:not(#notes):visible, #dot:visible').evaluateAll(
        (controls, min) => controls
          .filter((control) => control.getBoundingClientRect().height < min)
          .map((control) => control.id || control.textContent?.trim()),
        MIN_TAP_PX,
      );
      expect.soft(small, name).toEqual([]);
    }
  });
}

test('with reduced motion nothing moves by itself, and the steps jump to their end', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await tab(page, 'Close the gap').click();
  await page.getByRole('button', { name: '76 existing' }).click();
  expect(await sentence(page).textContent()).toBe('Sign 76 existing shops: the forecast reaches the goal.');
  await tab(page, 'What happened').click();
  expect(await page.locator('#forecast-plot .added.strong').textContent()).toBe('94');
});

test('without JavaScript both charts are still there', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(lineOf(page, 'forecast')).toBeVisible();
  await expect(page.locator('[data-line="break-even"]')).toBeVisible();
  await expect(page.locator('.no-script')).toBeVisible();
  await context.close();
});

test('a frame that starts with no size draws the charts once it has one', async ({ page }) => {
  await page.goto('/demos/go-live-forecast/open-sans-OFL.txt');
  await page.setContent(`<iframe src="${DEMO}" style="width:0;height:0;border:0"></iframe>`);
  const demo = page.frameLocator('iframe');
  await expect(demo.locator('#demo')).toHaveAttribute('data-ready', 'true');
  expect(problems.errors).toEqual([]);
  await page.locator('iframe').evaluate((frame) => (frame.style.cssText = 'width:300px;height:600px'));
  const plot = demo.locator('#forecast-plot');
  await expect
    .poll(async () => (await plot.locator('.lines').getAttribute('viewBox'))?.split(' ').map(parseFloat)[2])
    .toBeCloseTo((await plot.boundingBox())!.width, 0);
});

test('nothing shifts while the demo loads', async ({ page }) => {
  await delayScripts(page);
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  for (const path of [DEMO, PROJECT]) {
    await page.goto(path);
    if (path === PROJECT) await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    else await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
    expect(await layoutShift(page), path).toBe(0);
  }
});

test('the first load is small, fonts included', async () => {
  test.skip(test.info().project.name !== 'desktop', 'one build, one answer');
  const { gzipBytes, files } = await demoWeight('dist', 'demos/go-live-forecast/index.html');
  const html = readFileSync('dist/demos/go-live-forecast/index.html', 'utf8');
  const preloads = [...html.matchAll(/<link\b(?=[^>]*rel="preload")[^>]*href="([^"]+\.woff2)"/g)];
  expect(preloads).toHaveLength(4);
  for (const [, href] of preloads) expect(files).toContain(href);
  expect(gzipBytes).toBeLessThanOrEqual(MAX_FIRST_LOAD);
  expect(html).not.toContain('deliveryOnly');
  expect(existsSync('dist/demos/go-live-forecast/open-sans-OFL.txt')).toBe(true);
});

test('it is ready within a second on fast 4G', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', FAST_4G);
  await page.goto(DEMO, { waitUntil: 'commit' });
  await page.locator('#demo[data-ready]').waitFor();
  expect(await page.evaluate(() => performance.now())).toBeLessThan(READY_MS);
});

test.describe('with a finger, on a phone or on a laptop with a touch screen', () => {
  test.use({ hasTouch: true });

  test('every tap on the chart reads its own day, under the box too', async ({ page }) => {
    await openDemo(page);
    const plot = (await page.locator('#forecast-plot').boundingBox())!;
    const title = page.locator('#tip b');
    const days: (string | null)[] = [];
    for (const share of [0.7, 0.5, 0.4, 0.3, 0.2]) {
      await page.touchscreen.tap(plot.x + plot.width * share, plot.y + plot.height * 0.2);
      await expect(title).toBeVisible();
      days.push(await title.textContent());
    }
    expect(new Set(days).size, days.join(', ')).toBe(days.length);
    const box = (await page.locator('#tip').boundingBox())!;
    expect(box.x + box.width).toBeGreaterThan(plot.x + plot.width * 0.2);
  });
});

test('the day slider speaks the visitor’s mix, and a day in view after a zoom, before it has the focus', async ({ page }) => {
  await openDemo(page);
  const day = page.getByRole('slider', { name: 'Day on the chart' });
  await tab(page, 'Close the gap').click();
  await slider(page, 'New shops').fill('40');
  await expect(day).toHaveAttribute('aria-valuetext', /With your mix/);
  if (isPhone(page)) return;
  await tab(page, 'The forecast').click();
  await day.fill('10');
  await expect(day).toHaveAttribute('aria-valuetext', /^Jan 11, /);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(day).toHaveAttribute('aria-valuetext', /^Mar 1, /);
});

test('an open day box follows the chart while the forecast moves', async ({ page }) => {
  await openDemo(page);
  const tip = page.locator('#tip');
  const openLastDay = async () => {
    await page.locator('#day').focus();
    await page.keyboard.press('End');
  };
  await tab(page, 'Close the gap').click();
  await page.getByRole('button', { name: 'Half and half' }).click();
  await openLastDay();
  await expect(tip).toContainText('Dec 31, 2030');
  await expect(tip).toContainText(/With your mix100(\.\d)?$/);
  await tab(page, 'What happened').click();
  await openLastDay();
  await expect(tip).toContainText('What happened94');
});

test('a quick second press brings back the one line', async ({ page }) => {
  await openDemo(page);
  await tab(page, 'Why two types').click();
  await page.locator('#split').evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page.locator('#split')).toHaveText('Split by type of shop');
  await expect(page.locator('#split')).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(900);
  await expect(page.locator('#speed-chart').getByText('Existing −30%')).toHaveCount(0);
});

test('the dot calls for attention for a few seconds, then rests with its label', async ({ page }) => {
  test.skip(isPhone(page), 'on a phone the dot waits in the second step');
  await openDemo(page);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length), { timeout: 9000 })
    .toBe(0);
  await expect(page.locator('#dot')).toHaveText('Drag me');
  await expect(page.locator('#dot span')).toBeVisible();
});
