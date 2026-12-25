import { expect, test, type Page } from '@playwright/test';
import { buildStoreCards } from '../../src/demos/landrace/app/store-cards';
import { BAR_PX, PICKER_TITLE, h1, market, only, openScanInHost, pickButton, waitReady, type Scope } from './landrace-tools';

const DEMO = '/demos/landrace/';
const stores = buildStoreCards(market);

const WINDOWS = [
  [962, 768, '880x614'], [980, 768, '898x614'], [1000, 768, '918x614'],
  [1024, 768, '942x614'], [1024, 900, '942x720'], [1024, 1000, '942x760'],
  [1440, 768, '1038x614'], [1440, 900, '1038x720'], [1440, 1000, '1038x760'], [1440, 1200, '1038x760'],
] as const;
const WIDE = [880, 898, 918, 927, 928, 939, 940, 942, 1023, 1038];
const SHORT = [614, 640, 688, 703];
const FRAMES = [...WIDE.flatMap((width) => SHORT.map((height) => [width, height] as const)), [942, 760], [1038, 720], [1038, 760]] as const;
const MAX_EMPTY_PX = 20;
const MIN_MARGIN_PX = 16;
const MAX_MARGIN_PX = 80;
const STORY_GROWTH = 1.1;

async function openDemo(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(DEMO);
  await waitReady(page);
}

const measurePicker = (scope: Scope) =>
  scope.getByRole('region', { name: 'Dispensary picker' }).evaluate((section) => {
    const linesOf = (el: Element): DOMRect[] => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const lines: DOMRect[] = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        lines.push(...range.getClientRects());
      }
      return lines;
    };
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

    const rows = [...section.querySelectorAll('button')].map((button) => {
      const { top, right, bottom, left, width, height } = button.getBoundingClientRect();
      const parts = [...button.children].map(linesOf);
      const lines = parts.flat().sort((a, b) => a.top - b.top);
      let covered = top;
      const empty = lines.map((line) => {
        const band = line.top - covered;
        covered = Math.max(covered, line.bottom);
        return band;
      });
      return {
        top, right, bottom, left, width, height,
        maxEmpty: Math.max(...empty, bottom - covered),
        outside: lines.filter((l) => l.top < top || l.bottom > bottom || l.left < left || l.right > right).length,
        overlapping: parts.flatMap((a, i) => parts.slice(i + 1).flatMap((b) => a.filter((x) => b.some((y) => overlap(x, y))))).length,
        partLefts: parts.map((part) => Math.round(Math.min(...part.map((l) => l.left)))),
        partTops: parts.map((part) => Math.min(...part.map((l) => l.top))),
      };
    });
    const smallText = [...section.querySelectorAll('*')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()))
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12)
      .map((el) => el.textContent);
    const { scrollHeight, scrollWidth, clientHeight, clientWidth } = document.documentElement;
    const introTop = section.querySelector('h1')!.parentElement!.getBoundingClientRect().top;
    return { rows, smallText, introTop, scrollHeight, scrollWidth, clientHeight, clientWidth };
  });
type Picker = Awaited<ReturnType<typeof measurePicker>>;

function expectSoundRows({ rows, smallText, scrollWidth, clientWidth }: Picker, size: string): void {
  expect.soft(rows, `five stores, ${size}`).toHaveLength(stores.length);
  expect.soft(new Set(rows.map((row) => `${row.left} ${row.width}`)).size, `every row has the same width, ${size}`).toBe(1);
  for (const [i, row] of rows.entries()) {
    const label = `${stores[i]!.id}, ${size}`;
    if (i > 0) expect.soft(row.top, `one store per row, ${label}`).toBeGreaterThan(rows[i - 1]!.bottom);
    expect.soft(row.maxEmpty, `empty band, ${label}`).toBeLessThanOrEqual(MAX_EMPTY_PX);
    expect.soft(row.outside, `lines outside the row, ${label}`).toBe(0);
    expect.soft(row.overlapping, `lines on top of each other, ${label}`).toBe(0);
  }
  expect.soft(smallText, `text under 12px, ${size}`).toEqual([]);
  expect.soft(scrollWidth, `no sideways scrolling, ${size}`).toBe(clientWidth);
}

function expectAllInView({ rows, introTop, scrollHeight, clientHeight }: Picker, size: string): void {
  const topMargin = introTop - BAR_PX;
  expect.soft(scrollHeight, `no scrolling, ${size}`).toBe(clientHeight);
  expect.soft(topMargin, `top margin, ${size}`).toBeGreaterThanOrEqual(MIN_MARGIN_PX);
  expect.soft(topMargin, `top margin, ${size}`).toBeLessThanOrEqual(MAX_MARGIN_PX);
  expect.soft(clientHeight - rows.at(-1)!.bottom, `bottom margin, ${size}`).toBeCloseTo(topMargin, 0);
  expect.soft(new Set(rows.map((row) => row.partLefts.join(' '))).size, `columns line up, ${size}`).toBe(1);
}

test('on the project page, all five rows show without scrolling and hold no spare height', async ({ page }) => {
  only('laptop');
  for (const [width, height, frameSize] of WINDOWS) {
    await page.setViewportSize({ width, height });
    const frame = await openScanInHost(page);
    const picker = await measurePicker(frame);
    const size = `${picker.clientWidth}x${picker.clientHeight}`;
    expect.soft(size, `frame in a ${width}x${height} window`).toBe(frameSize);
    expectSoundRows(picker, size);
    expectAllInView(picker, size);
  }
});

test('the rows fit each frame, also with longer stories', async ({ page }) => {
  only('laptop');
  const longest = stores.map((store) => store.story).reduce((a, b) => (b.length > a.length ? b : a));
  const longer = `${longest} ${longest}`.slice(0, Math.ceil(longest.length * STORY_GROWTH));
  for (const [width, height] of FRAMES) {
    const size = `${width}x${height}`;
    await openDemo(page, width, height);
    const today = await measurePicker(page);
    expectSoundRows(today, size);
    expectAllInView(today, size);

    for (const { story } of stores) {
      await page.getByText(story, { exact: true }).evaluate((el, text) => (el.textContent = text), longer);
    }
    const later = await measurePicker(page);
    expectSoundRows(later, `${size}, longer stories`);
    expectAllInView(later, `${size}, longer stories`);
  }
});

test('the type is larger where a frame has the room, and never too small to read', async ({ page }) => {
  only('laptop');
  const story = page.getByText(stores[0]!.story, { exact: true });
  for (const [width, height, fontSize] of [
    [390, 760, 14], [879, 760, 14], [880, 614, 12], [942, 614, 12], [942, 760, 12],
    [1023, 760, 12], [1038, 703, 12], [1024, 704, 14], [1038, 720, 14], [1038, 760, 14],
  ] as const) {
    await openDemo(page, width, height);
    await expect.soft(story, `story, ${width}x${height}`).toHaveCSS('font-size', `${fontSize}px`);
  }
});

test('in narrower frames each row stacks its parts at their natural height', async ({ page }) => {
  only('laptop');
  for (const width of [320, 360, 390, 430, 560, 640, 686, 768, 879, 880, 900]) {
    const size = `${width}px`;
    await openDemo(page, width, 760);
    const picker = await measurePicker(page);
    expectSoundRows(picker, size);
    for (const row of picker.rows) {
      expect.soft(row.height, `tap target, ${size}`).toBeGreaterThanOrEqual(44);
      if (width < 640) expect.soft(row.partTops, `order, ${size}`).toEqual([...row.partTops].sort((a, b) => a - b));
    }
  }
});

test('a row is named by its store and its action, and the rest is its description', async ({ page }) => {
  only('laptop');
  await openDemo(page, 1038, 760);
  for (const { id, name, city, headline, story, productCount, photoPct, staleContentPct } of stores) {
    const row = pickButton(page, id);
    await expect(row).toHaveAccessibleName(`${name} Run the scan`);
    await expect(row).toHaveAccessibleDescription(new RegExp(`^${city} ${headline} ${RegExp.escape(story)} Products ${productCount} Photos ${photoPct}% Stale content ${staleContentPct}%`));
  }
  await pickButton(page, 'store-01').click();
  for (const { id, name } of stores) {
    await expect(pickButton(page, id)).toHaveAccessibleName(name);
    await expect(pickButton(page, id)).toHaveAccessibleDescription('');
  }
});

test('the first view says what the demo does', async ({ page }) => {
  only('laptop');
  for (const [width, height] of [[1038, 760], [1038, 720], [942, 760], [1038, 614], [942, 614], [880, 614], [686, 760], [320, 760]] as const) {
    const size = `${width}x${height}`;
    await openDemo(page, width, height);
    await expect(h1(page), size).toHaveText(PICKER_TITLE);
    const disclaimer = page.getByText('Invented dispensaries, with menus cut to 72 products or fewer. Simplified scoring.');
    await expect(disclaimer.filter({ visible: true }), size).toHaveCount(1);
    await expect(disclaimer.filter({ visible: true }), size).toBeInViewport({ ratio: 1 });
    const sentence = page.getByText('Each row hints at what its report puts first.');
    if (height === 614) await expect(sentence, size).toBeHidden();
    else await expect(sentence, size).toBeVisible();
  }
});
