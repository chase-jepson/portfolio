import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { listFiles } from './dist-files';
import { curlQuotes } from '../../src/lib/curly';
import { leadResults } from '../../src/lib/lead-line';
import { PROJECTS, WORK } from './helpers/pages';
import { delayScripts, layoutShift } from './layout-shift';

const ENTRIES = [...PROJECTS, ...WORK];
const USE_AI_DEMO = '/demos/use-ai/';
const SHORT_VIEWPORT_HEIGHT = 240;
const SETTLE_MS = 500;

function demoBody(page: Page) {
  return page.frameLocator('.demo-panel iframe:visible').locator('body');
}

function recordDemoRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/demos/') && request.isNavigationRequest()) urls.push(pathname);
  });
  return urls;
}

const summaryBox = async (page: Page) => (await page.locator('.demo-summary').boundingBox())!;

async function openWithDemoBelowFold(page: Page, path: string) {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: SHORT_VIEWPORT_HEIGHT });
  await page.goto(path);
  const panel = await page.locator('.demo-panel').boundingBox();
  expect(panel!.y, 'the demo panel starts below the fold').toBeGreaterThan(SHORT_VIEWPORT_HEIGHT);
}

for (const { slug, number, data } of ENTRIES) {
  const { title, org, kind } = data;
  const heading = data.heading ?? title;

  test(`every project page shows frame sections in order: ${slug}`, async ({ page }) => {
    await page.goto(`/work/${slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.locator('.breadcrumb')).toHaveText(
      `← ${kind === 'work' ? 'All work' : 'Apps'} / ${number} · ${org}`,
    );
    await expect(page.locator('.highlight')).toHaveCount(4);

    const sections = [
      page.locator('.breadcrumb'),
      page.getByRole('heading', { level: 1 }),
      page.locator('.lead-line'),
      page.locator('.demo-panel'),
      page.locator('.meta-row').last(),
      page.locator('.highlights'),
      page.getByRole('heading', { level: 2, name: 'Why it matters' }),
      page.getByRole('heading', { level: 2, name: 'How it works' }),
      page.getByRole('navigation', { name: 'More projects' }),
    ];
    for (const section of sections) await expect(section).toBeVisible();
    const boxes = await Promise.all(sections.map(async (section) => (await section.boundingBox())!));
    boxes.slice(1).forEach((box, i) => {
      const previous = boxes[i];
      const isBelow = box.y > previous.y;
      const isBeside = box.y === previous.y && box.x > previous.x;
      expect(isBelow || isBeside, `section ${i + 2} follows section ${i + 1}`).toBe(true);
    });
  });

  test(`no horizontal overflow: ${slug}`, async ({ page }) => {
    await page.goto(`/work/${slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test(`placeholder demo stays out of search results: ${slug}`, async ({ page }) => {
    test.skip(!existsSync(`dist/demos/placeholder/${slug}/index.html`), 'this demo is a real page now');
    await page.goto(`/demos/placeholder/${slug}/`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByText('Full demo coming soon.')).toBeVisible();
  });
}

const measureText = (text: Locator) =>
  text.evaluate((element) => {
    const node = element.firstChild as Text;
    const lines: { top: number; left: number; right: number; words: number }[] = [];
    for (const { index, 0: word } of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const { top, left, right } = range.getBoundingClientRect();
      const line = lines.at(-1);
      if (line && Math.abs(line.top - top) < 2) Object.assign(line, { right, words: line.words + 1 });
      else lines.push({ top, left, right, words: 1 });
    }
    return {
      width: element.getBoundingClientRect().width,
      fontSize: parseFloat(getComputedStyle(element).fontSize),
      widestLine: Math.max(...lines.map((line) => line.right - line.left)),
      wordsPerLine: lines.map((line) => line.words),
    };
  });

for (const { slug } of ENTRIES) {
  test(`the text under the demo fills its box, in readable type: ${slug}`, async ({ page }) => {
    await page.goto(`/work/${slug}/`);
    await page.getByRole('button', { name: 'Read as text' }).click();
    const { whole, beside } = await page.locator('.notes').evaluate((notes) => {
      const { paddingLeft, paddingRight, columnGap } = getComputedStyle(notes);
      const whole = notes.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      const [caption, control] = ['.demo-caption', '.as-text'].map((part) => notes.querySelector(part)!.getBoundingClientRect());
      const isBelow = control!.top >= caption!.bottom;
      return { whole, beside: isBelow ? whole : whole - control!.width - parseFloat(columnGap) };
    });
    for (const [name, minFontSize, room] of [['.demo-caption', 13, beside], ['.demo-summary', 16, whole]] as const) {
      const text = await measureText(page.locator(name));
      expect(text.width, `${name} box`).toBeCloseTo(room, 0);
      expect(text.fontSize, `${name} type size`).toBeGreaterThanOrEqual(minFontSize);
      if (text.wordsPerLine.length > 2) expect(text.widestLine / room, `${name} lines`).toBeGreaterThan(0.85);
    }
  });
}

const HIGHLIGHT_WIDTHS = [320, 360, 390, 430, 640, 768, 899, 900, 960, 1024, 1100, 1440];

test('the sync highlight never leaves one word alone on a line', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  for (const width of HIGHLIGHT_WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/chido-guey/');
    const last = page.locator('.highlight').last();
    const label = await measureText(last.locator('dt'));
    expect.soft(Math.min(...label.wordsPerLine), `label at ${width}px`).toBeGreaterThan(1);
    const value = await measureText(last.locator('dd'));
    expect.soft(value.wordsPerLine, `value at ${width}px`).toEqual([4]);
  }
});

test("Corc's three problems fit their cell on the home page and the project page", async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  for (const width of HIGHLIGHT_WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/work/corc/']) {
      const size = `${path} at ${width}px`;
      await page.goto(path);
      if (path === '/') await page.locator('.row[href="/work/corc/"]').focus();
      const cell = page.locator('.highlight').last();
      const [value, label] = [cell.locator('dd:first-of-type'), cell.locator('dt:first-of-type')];
      await expect(value, size).toHaveText('3 problems');
      expect.soft((await measureText(value)).wordsPerLine, `value, ${size}`).toEqual([2]);
      const text = await measureText(label);
      expect.soft(text.wordsPerLine.length, `label lines, ${size}`).toBeLessThanOrEqual(2);
      expect.soft(text.widestLine, `label width, ${size}`).toBeLessThanOrEqual(text.width);
    }
  }
});

test('a full-size demo stays tall enough on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/work/landrace-ops/');
  const stage = (await page.locator('.demo-panel .stage').boundingBox())!;
  expect(stage.height).toBeGreaterThanOrEqual(480);
});

test('previous and next wrap around the project list', async ({ page }) => {
  await page.goto('/work/landrace-ops/');
  const nav = page.getByRole('navigation', { name: 'More projects' });
  const prev = nav.getByRole('link', { name: /Previous/ });
  const next = nav.getByRole('link', { name: /Next/ });
  await expect(prev).toHaveAttribute('href', '/work/corc/');
  await expect(prev).toHaveText('← Previous 04 Corc the Cyborg');
  await expect(next).toHaveAttribute('href', '/work/use-ai/');
  await expect(next).toHaveText('Next → 02 Use AI');
});

test('corc page shows the In progress badge', async ({ page }) => {
  await page.goto('/work/corc/');
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await page.goto('/work/use-ai/');
  await expect(page.getByText('In progress', { exact: true })).toHaveCount(0);
});

test('the recommendation engine shows its Prototype badge', async ({ page }) => {
  await page.goto('/work/recommendation-prototype/');
  await expect(page.locator('.title').getByText('Prototype', { exact: true })).toBeVisible();
});

for (const { slug, data } of ENTRIES) {
  test(`the meta row links to what is public, and to nothing else: ${slug}`, async ({ page, isMobile }) => {
    const { site, appStore, github } = data.links ?? {};
    const expected = [
      ...(site ? [[`${new URL(site).hostname} ↗`, site]] : []),
      ...(appStore ? [['App Store ↗', appStore]] : []),
      ...(github ? [['GitHub ↗', github]] : []),
    ];
    await page.goto(`/work/${slug}/`);
    const links = page.locator('.meta-row .links a');
    await expect(links).toHaveText(expected.map(([text]) => `${text} (opens in a new tab)`));
    expect(await links.evaluateAll((all) => all.map((one) => one.getAttribute('href')))).toEqual(expected.map(([, href]) => href));
    const terms = ['By', 'Role', 'Stack', 'Years', ...(expected.length > 0 ? ['Links'] : [])];
    const shown = page.locator('.meta-row dt').filter({ visible: true });
    const isAbove = (term: string) => term === 'Links';
    await expect(shown).toHaveText([...terms.filter(isAbove), ...terms.filter((term) => !isAbove(term))]);
    const demo = (await page.locator('.demo-panel').boundingBox())!;
    const strip = (await page.locator('.highlights').boundingBox())!;
    for (const [i, term] of (await shown.allTextContents()).entries()) {
      const { y } = (await shown.nth(i).boundingBox())!;
      if (!isAbove(term)) expect(y > demo.y + demo.height && y < strip.y, `${term} is right below the demo`).toBe(true);
      else expect(y, `${term} is above the demo`).toBeLessThan(demo.y);
    }
  });
}

for (const { slug, data } of ENTRIES) {
  test(`one line above the demo says the role and what came of it: ${slug}`, async ({ page, isMobile }) => {
    await delayScripts(page);
    await page.goto(`/work/${slug}/`);
    const line = page.locator('.lead-line');
    const role = data.roleShort ?? data.role;
    const results = leadResults(data.highlights)
      .map(({ value, words }) => `${value} ${words}`.trim())
      .map((result) => (isMobile ? ` ${result[0]!.toUpperCase()}${result.slice(1)}` : ` · ${result}`));
    const shown = await line.evaluate((each) => (each as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
    expect(curlQuotes(shown)).toBe(curlQuotes(`Role: ${role}${results.join('')}`));
    const demo = (await page.locator('.demo-panel').boundingBox())!;
    const { height } = page.viewportSize()!;
    if (!isMobile) expect((await page.locator('.lead-row').boundingBox())!.height, 'one line').toBeLessThan(30);
    await expect(page.locator('.meta-row.below div').filter({ hasText: /^\s*Role/ })).toContainText(curlQuotes(data.role));
    expect(demo.y, 'the demo starts well inside the first screen').toBeLessThan(height * (isMobile ? 0.75 : 0.46));
    expect(await layoutShift(page)).toBe(0);
  });
}

test('the "Live demo" tag stays on one line beside a long name', async ({ page }) => {
  for (const slug of ['brand-cleanup', 'distributor-migration', 'migration-timeline', 'recommendation-prototype']) {
    await page.goto(`/work/${slug}/`);
    const tag = page.locator('.demo-panel .bar').getByText('Live demo');
    const lines = await tag.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
    });
    expect.soft(lines, slug).toBe(1);
  }
});

test('demo iframe is lazy', async ({ page }) => {
  const demoRequests = recordDemoRequests(page);
  await openWithDemoBelowFold(page, '/work/use-ai/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(SETTLE_MS);
  expect(demoRequests).toEqual([]);

  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect.poll(() => demoRequests).toContain(USE_AI_DEMO);
  await expect(demoBody(page)).toBeVisible();
});

test('page survives a failed demo', async ({ page }) => {
  const failed: string[] = [];
  page.on('requestfailed', (request) => failed.push(new URL(request.url()).pathname));
  await page.route('**/demos/**', (route) => route.abort());
  await page.goto('/work/use-ai/');
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect.poll(() => failed).toContain(USE_AI_DEMO);

  await expect(page.locator('.demo-caption')).not.toBeEmpty();
  await expect(page.locator('.demo-caption')).toBeVisible();
  await page.getByRole('button', { name: 'Read as text' }).click();
  await expect(page.locator('.demo-summary')).not.toBeEmpty();
  await expect.poll(() => summaryBox(page).then(({ height }) => height)).toBeGreaterThan(20);
  for (const highlight of await page.locator('.highlight').all()) {
    await expect(highlight).toBeVisible();
  }
  await expect(page.getByRole('heading', { level: 2, name: 'Why it matters' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'How it works' })).toBeVisible();
});

test('without JavaScript the demo still loads and its summary shows', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  const demoRequests = recordDemoRequests(page);
  await page.goto('/work/use-ai/');
  await expect.poll(() => demoRequests).toEqual([USE_AI_DEMO]);
  await expect(page.locator('.demo-panel iframe:visible')).toHaveCount(1);
  expect((await summaryBox(page)).height).toBeGreaterThan(20);
  await expect(page.getByRole('button', { name: 'Read as text' })).toBeHidden();
  await context.close();
});

test('under the demo stands one caption, and the long text waits behind "Read as text"', async ({ page }) => {
  await page.goto('/work/use-ai/');
  const summary = page.locator('.demo-summary');
  await expect(page.locator('.demo-caption')).toBeVisible();
  expect((await summaryBox(page)).height).toBeLessThanOrEqual(1);
  expect(await page.locator('.demo-panel').ariaSnapshot()).toContain((await summary.textContent())!.slice(0, 40));

  const button = page.getByRole('button', { name: 'Read as text' });
  await button.focus();
  await page.keyboard.press('Enter');
  expect((await summaryBox(page)).height).toBeGreaterThan(20);
  await page.getByRole('button', { name: 'Hide the text' }).click();
  expect((await summaryBox(page)).height).toBeLessThanOrEqual(1);
});

test('the "Read as text" control is easy to tap on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto('/work/use-ai/');
  const { width, height } = (await page.getByRole('button', { name: 'Read as text' }).boundingBox())!;
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
});

for (const { slug } of ENTRIES) {
  test(`the steps of the work run in one band as wide as the page: ${slug}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
    await page.goto(`/work/${slug}/`);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const { band, room, cut } = await page.locator('.arch').evaluate((list) => {
        const { left, right } = list.getBoundingClientRect();
        const main = document.querySelector('main')!.getBoundingClientRect();
        const boxes = [...list.querySelectorAll('.box')];
        return {
          band: [left, right].map(Math.round),
          room: [main.left, main.right].map(Math.round),
          cut: boxes.filter((box) => box.scrollWidth > box.clientWidth).map((box) => box.textContent),
        };
      });
      expect.soft(band, `${width}px`).toEqual(room);
      expect.soft(cut, `${width}px`).toEqual([]);
      if (width > 640) continue;
      const widths = await page.locator('.arch .box').evaluateAll((all) => all.map((box) => Math.round(box.getBoundingClientRect().width)));
      expect.soft(new Set(widths).size, `${width}px, one width for every step`).toBe(1);
    }
  });
}

test('loading the demo never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await openWithDemoBelowFold(page, '/work/use-ai/');
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect(demoBody(page)).toBeVisible();
  expect(await layoutShift(page)).toBe(0);
});

test('source comments never reach the built HTML', () => {
  const pages = listFiles('dist').filter((file) => file.endsWith('.html'));
  expect(pages.length).toBeGreaterThan(ENTRIES.length);
  const leaks = pages.filter((file) => readFileSync(file, 'utf8').includes('<!-- source'));
  expect(leaks).toEqual([]);
});
