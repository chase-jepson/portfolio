import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { GROUP_NAMES, WORK_GROUPS } from '../../src/data/work-groups';
import { PUBLIC_REPO } from '../../src/lib/public-repo';
import { listFiles } from './dist-files';
import { PROJECTS, WORK, type Entry } from './helpers/pages';
import { layoutShift } from './layout-shift';

const MIN_TAP_PX = 44;
const WIDTHS = [320, 360, 390, 430, 639, 640, 768, 960, 999, 1000, 1024, 1119, 1120, 1440];
const PERSONAL = ['Landrace Ops', 'Use AI', 'Chido Güey', 'Corc the Cyborg'];
const PAGES: { path: string; heading: string; entries: Entry[]; level: number }[] = [
  { path: '/work/', heading: 'All work', entries: WORK, level: 3 },
  { path: '/projects/', heading: 'Apps', entries: PROJECTS, level: 2 },
];

const cards = (page: Page) => page.locator('.card');
const more = (page: Page) => page.getByRole('navigation', { name: 'More projects' }).getByRole('link');

for (const { path, heading, entries, level } of PAGES) {
  test.describe(path, () => {
    test('has a card for each entry, in order, with its own facts', async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(cards(page)).toHaveCount(entries.length);
      for (const [i, { slug, number, data }] of entries.entries()) {
        const card = cards(page).nth(i);
        const link = card.getByRole('heading', { level }).getByRole('link', { name: data.title, exact: true });
        await expect(link, slug).toHaveAttribute('href', `/work/${slug}/`);
        await expect(card.locator('.poster-number'), slug).toHaveText(number);
        await expect(card.locator('.summary'), slug).toHaveText(data.summary);
        await expect(card.locator('.hint'), slug).toHaveText(data.hint);
      }
    });

    test('the whole card is one link and one tab stop, and the scene is part of it', async ({ page, isMobile }) => {
      await page.goto(path);
      const [first, second] = [cards(page).nth(0), cards(page).nth(1)];
      await expect(first.locator('iframe')).toHaveCount(1);
      await first.getByRole('link').focus();
      const outline = await first.getByRole('link').evaluate((link) => getComputedStyle(link, '::after').outlineStyle);
      expect(outline).toBe('solid');
      await page.keyboard.press('Tab');
      await expect(second.getByRole('link')).toBeFocused();

      const scene = first.locator('.scene-box');
      await scene.scrollIntoViewIfNeeded();
      const { x, y, width, height } = (await scene.boundingBox())!;
      const point = [x + width / 2, y + height / 2] as const;
      if (isMobile) await page.touchscreen.tap(...point);
      else await page.mouse.click(...point);
      await expect(page).toHaveURL(`/work/${entries[0]!.slug}/`);
    });

    test('at every width nothing overflows, overlaps, or gets cut', async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
      await page.goto(path);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
        const wrong = await cards(page).evaluateAll((all) =>
          all.flatMap((card) => {
            const outer = card.getBoundingClientRect();
            const name = card.querySelector('.title a')!.textContent!.trim();
            const bottoms = ['.scene-box', '.title', '.summary', '.hint'].map((part) => card.querySelector(part)!.getBoundingClientRect());
            const poster = card.querySelector('.poster-title')!;
            return [
              ...bottoms.flatMap((one, i) => (i > 0 && one.top < bottoms[i - 1]!.bottom - 0.5 ? [`${name}: part ${i} overlaps`] : [])),
              ...bottoms.flatMap((one) => (one.right > outer.right + 0.5 || one.bottom > outer.bottom + 0.5 ? [`${name}: leaves its card`] : [])),
              ...(poster.scrollWidth > poster.clientWidth ? [`${name}: the poster cuts its title`] : []),
              ...(poster.getBoundingClientRect().top < outer.top + 44 ? [`${name}: the poster runs into its number`] : []),
            ];
          }),
        );
        expect.soft(wrong, `${width}px`).toEqual([]);
      }
    });

    test('nothing moves while the page and its scenes load', async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      expect(await layoutShift(page)).toBe(0);
    });
  });
}

test('Work has the four groups, each with its count and a link that goes there', async ({ page }) => {
  await page.goto('/work/');
  const names = WORK_GROUPS.map((group) => GROUP_NAMES[group]);
  const counts = WORK_GROUPS.map((group) => WORK.filter(({ data }) => data.group === group).length);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(names);
  await expect(page.locator('.count')).toHaveText(counts.map((count) => `${count} demos`));
  const links = page.getByRole('navigation', { name: 'Groups' }).getByRole('link');
  await expect(links).toHaveText(names.map((name, i) => `${name} ${counts[i]}`));
  await links.last().click();
  await expect(page).toHaveURL('/work/#development');
  await expect(page.getByRole('heading', { name: 'Development' })).toBeInViewport({ ratio: 1 });
});

test('the first screen of Work already shows a whole scene, and it moves', async ({ page, isMobile }) => {
  await page.goto('/work/');
  const box = (await page.locator('.scene-box').first().boundingBox())!;
  const { height } = page.viewportSize()!;
  expect(box.y, 'top of the first scene').toBeLessThan(height * (isMobile ? 0.6 : 0.42));
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  await expect
    .poll(() =>
      page.locator('.scene-box iframe').first().evaluate((frame: HTMLIFrameElement) =>
        frame.contentDocument!.getAnimations().filter(({ playState }) => playState === 'running').length,
      ),
    )
    .toBeGreaterThan(0);
});

test('Work shows no personal project, and no link to one', async ({ page }) => {
  await page.goto('/work/');
  for (const { slug } of PROJECTS) await expect(page.locator(`main a[href*="${slug}"]`)).toHaveCount(0);
  const words = await page.locator('main').innerText();
  for (const name of PERSONAL) expect(words).not.toContain(name);
});

test('the Prototype badge shows wherever the engine is listed', async ({ page }) => {
  for (const path of ['/work/', '/search/']) {
    await page.goto(path);
    const entry = page.locator('.row, .card').filter({ hasText: 'Product Recommendation Engine' });
    await expect(entry.getByText('Prototype', { exact: true }), path).toBeVisible();
  }
});

test('Previous, Next, and the way back stay within their own kind', async ({ page }) => {
  const last = WORK.at(-1)!;
  await page.goto(`/work/${WORK[0]!.slug}/`);
  await expect(more(page)).toHaveText([`← Previous ${last.number} ${last.data.title}`, `Next → 02 ${WORK[1]!.data.title}`]);
  await page.goto('/work/landrace-ops/');
  await expect(more(page)).toHaveText(['← Previous 04 Corc the Cyborg', 'Next → 02 Use AI']);
  await page.locator('.breadcrumb a').first().click();
  await expect(page).toHaveURL('/projects/');
});

test('the group name stays in view while its cards scroll by', async ({ page }) => {
  await page.goto('/work/');
  await cards(page).nth(3).evaluate((card) => card.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(page.getByRole('heading', { name: 'Product management' })).toBeInViewport({ ratio: 1 });
});

test('a card that sits under the group name moves out from under it when it takes focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'on a wide page the group name stands beside the cards');
  await page.goto('/work/');
  const link = cards(page).nth(1).getByRole('link');
  const head = page.locator('.head').first();
  await link.evaluate((title) => scrollBy({ top: title.getBoundingClientRect().top - 10, behavior: 'instant' }));
  await cards(page).nth(2).getByRole('link').evaluate((next: HTMLElement) => next.focus({ preventScroll: true }));
  await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();
  await expect
    .poll(async () => {
      const { y, height } = (await head.boundingBox())!;
      return (await link.boundingBox())!.y - (y + height);
    })
    .toBeGreaterThanOrEqual(0);
});

test('on a phone every link and button is at least 44px tall', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  for (const [path, selector] of [['/work/', '.jump a, .pause, .card'], ['/projects/', '.pause, .card'], ['/', '.row, .more a, .pause']] as const) {
    await page.goto(path);
    const heights = await page.locator(selector).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights), path).toBeGreaterThanOrEqual(MIN_TAP_PX);
  }
});

test.describe('the build', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'reads the build, so once is enough'));
  const texts = () =>
    listFiles('dist')
      .filter((file) => /\.(html|js|css|txt|xml|json|svg)$|_headers$/.test(file))
      .map((file) => ({ file, text: readFileSync(file, 'utf8') }));

  test('links to the public code of a project, and to no other repository', () => {
    const REPO = /https?:\/\/(?:www\.)?github\.com\/chase-jepson\/[\w.-]+/gi;
    const found = new Set(texts().flatMap(({ text }) => text.match(REPO) ?? []));
    const approved = [...PROJECTS, ...WORK].flatMap(({ data }) => data.links?.github ?? []);
    expect([...found].toSorted()).toEqual(approved.toSorted());
    expect(approved.filter((link) => !PUBLIC_REPO.test(link))).toEqual([]);
  });

  test('no longer says "AI tools" for a group', () => {
    const found = texts().filter(({ text }) => /ai-tools|· AI tools/.test(text));
    expect(found.map(({ file }) => file)).toEqual([]);
  });

  test('keeps the scenes out of the sitemap, and lists the Projects page', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    expect(sitemap).not.toContain('/demos/');
    expect(sitemap).toContain('https://chasejepson.com/projects/');
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain('https://chasejepson.com/projects/');
  });
});
