import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/customer-health-score/';
const MAX_FIRST_LOAD = 90 * 1024;
const SIZES = [[278, 480], [278, 675], [320, 675], [348, 675], [390, 675], [640, 640], [768, 640], [899, 640], [900, 700], [1038, 720], [1440, 760]] as const;
const MIN_TAP = 44;
const isPhone = (page: Page) => page.viewportSize()!.width < 640;

type Root = Page | FrameLocator;
const go = (root: Root) => root.locator('[data-part="go"]');
const title = (root: Root) => root.locator('[data-part="title"]');
const text = (root: Root) => root.locator('[data-part="text"]');
const row = (root: Root, name: string) => root.locator(`[data-account="${name}"]`);
const step = (root: Root, name: string) => root.getByRole('tab', { name });

async function openDemo(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', '');
}

test('the investigation: same tier, one part differs, the rows say when, and the line misses it', async ({ page }) => {
  await page.goto('/work/customer-health-score/');
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = page.frameLocator('.demo-panel iframe:visible');
  await expect(demo.locator('#demo')).toHaveAttribute('data-ready', '');
  await expect(title(demo)).toHaveText('Same tier. Why is one at risk?');
  await expect(row(demo, 'Saltmarrow Supply')).toContainText(/Tier 1.*Healthy/s);
  await expect(row(demo, 'Moonmilk Trading Post')).toContainText(/Tier 1.*At Risk/s);
  const scrollY = await page.evaluate(() => window.scrollY);

  await row(demo, 'Moonmilk Trading Post').getByRole('button', { name: /^Tier 1/ }).click();
  await expect(title(demo)).toHaveText('Worth about the same');
  await expect(demo.getByRole('row', { name: /^ARR/ })).toContainText(/1,440.*1,416/s);

  await go(demo).click();
  await demo.getByRole('button', { name: /^Red Flags/ }).click();
  await expect(text(demo)).toContainText('Same for both: 10 out of 10');
  await demo.getByRole('button', { name: /^Business Metrics/ }).click();

  await expect(title(demo)).toHaveText('One of them is selling less');
  await demo.getByRole('button', { name: /^Moonmilk/ }).click();
  await expect(text(demo)).toContainText(/Moonmilk went from 17,115 sales to [\d,]+\. Down \d\d%\./);
  await demo.getByRole('button', { name: /^Saltmarrow/ }).click();
  await expect(text(demo)).toContainText('Up 2%.');

  await go(demo).click();
  await expect(title(demo)).toHaveText('The rating is older than the fall');
  const fall = demo.getByRole('row', { name: /^Jun 12 / });
  const isInItsBox = await fall.evaluate((element) => {
    const box = element.closest('[data-part="scroll"]')!.getBoundingClientRect();
    const { top, bottom } = element.getBoundingClientRect();
    return top >= box.top && bottom <= box.bottom;
  });
  expect(isInItsBox).toBe(true);

  await go(demo).click();
  const list = demo.locator('.follow');
  await expect(list.locator(`[data-account="Moonmilk Trading Post"]`)).toHaveCount(0);
  await go(demo).click();
  await expect(list.locator(`[data-account="Moonmilk Trading Post"]`)).toContainText('42.5');
  await expect(demo.getByRole('switch')).toBeChecked();
  await expect(title(demo)).toHaveText('A person’s opinion moved it');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);

  await go(demo).click();
  await expect(title(demo)).toHaveText('Same tier. Why is one at risk?');
});

test('value and risk stay apart: a line in the table, at every width', async ({ page }) => {
  await openDemo(page);
  const cells = await row(page, 'Moonmilk Trading Post').locator('th, td').evaluateAll((all) =>
    all.filter((cell) => (cell as HTMLElement).offsetWidth > 0).map((cell) => getComputedStyle(cell).borderLeftColor),
  );
  const lines = cells.filter((color) => color === 'rgb(172, 79, 40)');
  expect(lines).toHaveLength(1);
  expect(cells.indexOf('rgb(172, 79, 40)')).toBe(isPhone(page) ? 2 : 3);
});

test('the filters narrow the table, and an empty result has a way back', async ({ page }) => {
  await openDemo(page);
  const rows = page.locator('[data-account]');
  await expect(rows).toHaveCount(6);
  await page.getByLabel('Health Score', { exact: true }).focus();
  await page.getByLabel('Health Score', { exact: true }).selectOption('Below 50');
  await expect(rows).toHaveCount(1);
  await expect(page.getByLabel('Health Score', { exact: true })).toBeFocused();
  await page.getByLabel('Account Tier', { exact: true }).selectOption('Tier 1');
  await expect(page.getByText('No accounts match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(rows).toHaveCount(6);
});

test('works with the keyboard alone', async ({ page }) => {
  test.skip(isPhone(page), 'phones have no Tab key');
  await openDemo(page);
  await page.keyboard.press('Tab');
  await expect(step(page, 'Dashboard')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(step(page, 'Risk')).toBeFocused();
  await page.getByRole('button', { name: /^Usage & Adoption/ }).focus();
  await page.keyboard.press('Enter');
  await expect(text(page)).toContainText('Same for both: 8 out of 10');
  await expect(page.getByRole('button', { name: /^Usage & Adoption/ })).toBeFocused();
  await page.getByRole('button', { name: /^Business Metrics/ }).press('Enter');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(go(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.getByRole('switch').press('Space');
  await expect(page.getByRole('switch')).toBeFocused();
  await expect(title(page)).toHaveText('A person’s opinion moved it');
});

const STEPS = ['Dashboard', 'Value', 'Risk', 'Usage', 'Source', 'Blind spot'];

test('nothing runs off the side in any step', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await openDemo(page);
    for (const name of STEPS) {
      await step(page, name).click();
      const extra = await page.evaluate(() => {
        const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
        const boxes = [...document.querySelectorAll<HTMLElement>('.product, .card, .scroll, .tabs button, .guide, .trail li, .pick, .part, .page-head')];
        const cut = boxes.filter((box) => box.scrollWidth > box.clientWidth + 1).map(({ className }) => className);
        return { page: [scrollWidth - clientWidth, scrollHeight - clientHeight], cut };
      });
      expect.soft(extra, `${name} at ${width} by ${height}`).toEqual({ page: [0, 0], cut: [] });
    }
  }
});

test('on a phone, everything to press is big enough for a finger', async ({ page }) => {
  test.skip(!isPhone(page), 'fingers only');
  await openDemo(page);
  for (const name of STEPS) {
    await step(page, name).click();
    const small = await page.locator('button:visible, select:visible, label.switch:visible').evaluateAll(
      (controls, min) => controls.filter((control) => control.getBoundingClientRect().height < min).map((control) => control.textContent!.trim()),
      MIN_TAP,
    );
    expect.soft(small, name).toEqual([]);
  }
});

test('on a phone, the dark button keeps its place from step to step', async ({ page }) => {
  test.skip(!isPhone(page), 'on wide frames it sits beside the text');
  await page.setViewportSize({ width: 348, height: 675 });
  await openDemo(page);
  const tops = [];
  for (const name of STEPS) {
    await step(page, name).click();
    tops.push((await go(page).boundingBox())!.y);
  }
  expect(new Set(tops).size).toBe(1);
});

test('with less motion, nothing animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  for (const name of STEPS) {
    await step(page, name).click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
});

test('the first screen is in the page itself, and nothing moves when the script starts', async ({ page }) => {
  await delayScripts(page);
  await page.goto(DEMO);
  await expect(title(page)).toHaveText('Same tier. Why is one at risk?');
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', '');
  expect(await layoutShift(page)).toBe(0);
});

test('the first load stays under its limit', async () => {
  const { gzipBytes, files } = await demoWeight('dist', 'demos/customer-health-score/index.html');
  expect(files.some((file) => file.endsWith('.js'))).toBe(true);
  expect(gzipBytes).toBeLessThan(MAX_FIRST_LOAD);
  test.info().annotations.push({ type: 'weight', description: `${(gzipBytes / 1024).toFixed(1)} KB` });
});

test('without JavaScript, the page tells the story in words', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${test.info().project.use.baseURL}${DEMO}`);
  await expect(page.locator('.no-script')).toContainText('Its customer success manager’s rating is older than the fall');
  await context.close();
});

const LINE_COLORS = { steady: [78, 140, 186], falling: [228, 86, 33] };
const SLICES = 20;

async function paintedSlices(page: Page): Promise<Record<string, boolean[]>> {
  const picture = (await page.locator('.plot').screenshot()).toString('base64');
  const reader = await page.context().newPage();
  const painted = await reader.evaluate(async ({ picture, colors, slices }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const hasColor = (color: number[], slice: number) => {
      for (let x = Math.floor((slice * image.width) / slices); x < ((slice + 1) * image.width) / slices; x += 1) {
        for (let y = 0; y < image.height; y += 1) {
          const at = (y * image.width + x) * 4;
          if (color.every((value, i) => Math.abs(data[at + i]! - value) < 12)) return true;
        }
      }
      return false;
    };
    return Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, Array.from({ length: slices }, (_, i) => hasColor(color, i))]));
  }, { picture, colors: LINE_COLORS, slices: SLICES });
  await reader.close();
  return painted;
}

for (const width of [768, 1038, 1440]) {
  test(`with motion on, both usage lines end up drawn from side to side at ${width}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
    await page.setViewportSize({ width, height: 720 });
    await openDemo(page);
    await step(page, 'Usage').click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
    await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
    const everywhere = Array.from({ length: SLICES }, () => true);
    const { steady, falling } = await paintedSlices(page);
    expect(falling).toEqual(everywhere);
    expect(steady!.slice(12)).toEqual(everywhere.slice(12));
  });
}

for (const kind of DOUBLE_PRESSES) {
  test(`a double press moves one step, so nobody misses the ending (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await openDemo(page);
    await doublePress(go(page), kind);
    await expect(title(page)).toHaveText('Worth about the same');
    await step(page, 'Source').click();
    await doublePress(go(page), kind);
    await expect(page.getByRole('switch')).not.toBeChecked();
  });
}

test('two fast taps on neighboring steps open both', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'the steps are close together on a phone only');
  await openDemo(page);
  const [second, third] = await Promise.all(['Value', 'Risk'].map(async (name) => (await step(page, name).boundingBox())!));
  expect(third!.x - second!.x).toBeLessThan(40);
  for (const box of [second!, third!]) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(step(page, 'Risk')).toHaveAttribute('aria-selected', 'true');
});

test('two fast presses of Enter on the guide are two steps', async ({ page }) => {
  await openDemo(page);
  await go(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(title(page)).not.toHaveText('Worth about the same');
  await expect(title(page)).not.toHaveText('Same tier. Why is one at risk?');
});

test('the bars grow when the step opens, not at every click', async ({ page }) => {
  await openDemo(page);
  await step(page, 'Risk').click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await page.getByRole('button', { name: /^Red Flags/ }).click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('"Show all" puts the focus on the first filter', async ({ page }) => {
  await openDemo(page);
  await page.getByLabel('Account Tier', { exact: true }).selectOption('Tier 1');
  await page.getByLabel('Health Score', { exact: true }).selectOption('Below 50');
  await page.getByRole('button', { name: 'Show all' }).press('Enter');
  await expect(page.getByLabel('Account Tier', { exact: true })).toBeFocused();
});

test('when the filters hide the two customers, the dark button brings both back', async ({ page }) => {
  await openDemo(page);
  const labels = page.locator('.is-pair [data-action="risk"]');
  await expect(labels).toHaveCount(2);
  await page.getByLabel('Account Tier', { exact: true }).selectOption('Tier 2');
  await expect(labels).toHaveCount(0);
  await expect(go(page)).toHaveText('Show both Tier 1 customers');
  await go(page).press('Enter');
  await expect(labels).toHaveCount(2);
  await expect(go(page)).toHaveText('Compare their value');
  await expect(go(page)).toBeFocused();
  await expect(page.getByLabel('Account Tier', { exact: true })).toHaveValue('');
});
