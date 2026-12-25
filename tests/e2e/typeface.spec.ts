import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { listFiles } from './dist-files';
import { ALL_PAGES, WORK } from './helpers/pages';
import { layoutShift } from './layout-shift';

const WIDTHS = [320, 390, 430, 640, 768, 1024, 1120, 1440];
const SYMBOLS = ['→', '←', '⌘'];
const FONT_DELAY_MS = 1000;
const PAGE_MS = 5_000;
const FULL_PAGE_HEIGHT = 4000;

const fontName = (url: string) => /([\w-]+)\.[\w-]{8}\.woff2$/.exec(url)?.[1] ?? url;

function readingText(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const texts: Record<string, string> = {};
    const add = ({ fontFamily, fontStyle, fontWeight }: CSSStyleDeclaration, text: string) => {
      if (!fontFamily.startsWith('Jost') || !text.trim()) return;
      const file = `jost-${Number(fontWeight) >= 600 ? 600 : 400}${fontStyle === 'italic' ? '-italic' : ''}`;
      texts[file] = (texts[file] ?? '') + text;
    };
    for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
      if (element.closest('script, style, noscript')) continue;
      const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
      const typed = element instanceof HTMLInputElement ? element.value : '';
      add(getComputedStyle(element), [...own.map((node) => node.textContent), typed].join(''));
      for (const pseudo of ['::before', '::after']) {
        const style = getComputedStyle(element, pseudo);
        add(style, /^"([^"]*)"/.exec(style.content)?.[1] ?? '');
      }
    }
    return texts;
  });
}

test.describe('the font files', () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== 'desktop', 'the same at every width');
  });

  test('Jost draws every character that the site sets in it', async ({ page }) => {
    test.setTimeout(ALL_PAGES.length * PAGE_MS);
    const used: Record<string, Set<string>> = {};
    for (const path of ALL_PAGES) {
      await page.goto(path);
      for (const [file, text] of Object.entries(await readingText(page))) {
        used[file] = new Set([...(used[file] ?? []), ...text.replaceAll(/\s/g, '')]);
      }
    }
    expect(Object.keys(used).sort()).toEqual(['jost-400', 'jost-400-italic', 'jost-600']);

    await page.goto('/skills/');
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('DOM.enable');
    await devtools.send('CSS.enable');
    for (const [file, characters] of Object.entries(used)) {
      await page.evaluate(
        ([name, list]) => {
          const probe = document.createElement('div');
          probe.id = name!;
          probe.style.cssText = `font: ${name!.includes('italic') ? 'italic' : ''} ${/\d+/.exec(name!)![0]} 16px var(--text)`;
          probe.append(...[...list!].map((text) => Object.assign(document.createElement('span'), { textContent: text })));
          document.body.append(probe);
        },
        [file, [...characters].join('')],
      );
      const { root } = await devtools.send('DOM.getDocument', { depth: 0 });
      const { nodeIds } = await devtools.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: `#${file} span` });
      expect(nodeIds.length).toBe(characters.size);
      const missing: string[] = [];
      for (const [i, character] of [...characters].entries()) {
        const { fonts } = await devtools.send('CSS.getPlatformFontsForNode', { nodeId: nodeIds[i]! });
        if (!fonts.every((font) => font.isCustomFont && font.familyName.startsWith('Jost'))) missing.push(character);
      }
      expect(missing.filter((character) => !SYMBOLS.includes(character)), `characters missing from ${file}`).toEqual([]);
    }
  });

  for (const path of ALL_PAGES) {
    test(`${path} preloads the files that its text uses, and downloads each one once`, async ({ page }) => {
      test.skip(path === '/work/' && WORK.length === 0, 'its only upright text is the summaries of work entries');
      const downloads: string[] = [];
      page.on('request', (request) => {
        const isOwn = request.frame() === page.mainFrame();
        if (request.resourceType() === 'font' && isOwn) downloads.push(fontName(request.url()));
      });
      await page.goto(path, { waitUntil: 'networkidle' });
      const needed = Object.keys(await readingText(page)).sort();
      const preloads = await page
        .locator('link[rel="preload"][as="font"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
      expect(preloads.map(fontName).sort()).toEqual(needed);
      expect(downloads.sort()).toEqual(needed);
    });
  }

  test('browsers may keep every font file for good', () => {
    const fonts = listFiles('dist').filter((file) => file.endsWith('.woff2')).map((file) => file.slice('dist'.length));
    expect(fonts.map(fontName).filter((name) => name.startsWith('jost')).toSorted()).toEqual(['jost-400', 'jost-400-italic', 'jost-600']);
    expect(fonts.every((font) => /^\/_astro\/.+\.[\w-]{8}\.woff2$/.test(font)), 'hashed names').toBe(true);
    expect(readFileSync('dist/_headers', 'utf8')).toContain(
      '\n/_astro/*.woff2\n  Cache-Control: public, max-age=31536000, immutable\n',
    );
  });

  test('the license comes with the fonts', async ({ request }) => {
    const license = await request.get('/fonts/OFL.txt');
    expect(license.status()).toBe(200);
    const text = await license.text();
    expect(text).toContain('Copyright 2020 The Jost Project Authors');
    expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });
});

for (const path of ALL_PAGES) {
  test(`${path} shows its text at once and moves nothing when Jost is late`, async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: FULL_PAGE_HEIGHT });
    await page.route('**/*.woff2', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, FONT_DELAY_MS));
      await route.continue();
    });
    const late = page.waitForResponse((response) => response.url().endsWith('.woff2'));
    await page.goto(path);
    await late;
    expect(await layoutShift(page)).toBe(0);
    const firstPaint = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]!.startTime);
    expect(firstPaint).toBeLessThan(FONT_DELAY_MS);
  });
}

test.describe('the roles', () => {
  const ROLES = {
    '--title': {
      '/': ['h1', '.index .title', '.highlight dd'],
      '/about/': ['h1', 'h2', '.word', '.stop-body p.line', '.route strong', '.back .text', '.build-quote p'],
      '/skills/': ['h1', 'h2:not(.sr-only)', '.skills-demo h3', '.proof strong'],
      '/work/': ['h1', 'h2', '.card .title a', '.poster-title'],
      '/work/landrace-ops/': ['h1', '.highlight dd', '.prev-next a', '.columns .lead p'],
      '/not-a-page/': ['h1', 'main li a'],
    },
    '--text': {
      '/': ['.tenure', '.role', '.headline', '.lede', '.more', '.fact'],
      '/about/': ['.page-intro', '.front .text', '.meaning', '.tab .title', '.tab .when', '.route p', '.next'],
      '/skills/': ['.page-intro', '.replay', '.status p', '.how li', '.note', '.scope', '.proof dt'],
      '/work/': ['.page-intro', '.card .summary', '.hint'],
      '/work/landrace-ops/': ['.page-intro', '.demo-summary', '.columns section:not(.lead) p'],
      '/not-a-page/': ['.note', '.home a'],
    },
    '--mono': {
      '/': ['header nav a', '.highlight dt', '.index .org', '.index .status', '.links a'],
      '/about/': ['.eyebrow', '.say', '.day-nav a', '.stop-body .city', '.credit'],
      '/skills/': ['footer a', '[role="tab"] code', '[data-action]', '.transcript', '.who', 'summary'],
      '/work/': ['.jump a', '.count', '.poster-number', '.pause'],
      '/work/landrace-ops/': ['.breadcrumb', '.meta-row', '.demo-caption', '.prev-next small'],
      '/not-a-page/': ['.label', 'h2', '.number'],
    },
  };

  for (const [role, pages] of Object.entries(ROLES)) {
    test(`${role} sets what it should`, async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'the same at every width');
      for (const [path, selectors] of Object.entries(pages)) {
        await page.goto(path);
        const wrong = await page.evaluate(
          ([name, list]) => {
            const probe = document.createElement('p');
            probe.style.fontFamily = `var(${name as string})`;
            document.body.append(probe);
            const { fontFamily } = getComputedStyle(probe);
            return (list as string[]).filter((selector) => {
              const found = [...document.querySelectorAll(selector)];
              return found.length === 0 || found.some((element) => getComputedStyle(element).fontFamily !== fontFamily);
            });
          },
          [role, selectors],
        );
        expect(wrong, path).toEqual([]);
      }
    });
  }

  test('the previews keep the type of their own apps', async ({ page }) => {
    for (const slug of ['landrace-ops', 'use-ai', 'chido-guey', 'corc']) {
      await page.goto(`/demos/previews/${slug}/`);
      const families = await page
        .locator('.scene > *, .scene > * *')
        .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).fontFamily));
      expect(families.length, slug).toBeGreaterThan(10);
      expect(families.filter((family) => family.includes('Jost')), slug).toEqual([]);
      const wrapping = await page
        .locator('.scene :is(.lines p, .kicker, .word)')
        .evaluateAll((lines) => lines.map((line) => getComputedStyle(line).textWrapMode));
      expect(wrapping.filter((mode) => mode !== 'nowrap'), slug).toEqual([]);
    }
  });
});

test.describe('the lines', () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  });

  for (const path of ALL_PAGES) {
    test(`the intro never leaves one word alone on its last line: ${path}`, async ({ page }) => {
      await page.goto(path);
      if (path === '/search/') return expect(page.locator('.page-intro, .lede, .note')).toHaveCount(0);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const lines = await page.locator('.page-intro, .lede, .note').first().evaluate((intro) => {
          const text = [...intro.childNodes].find((node) => node.textContent!.trim())!;
          const words = [...text.textContent!.matchAll(/\S+/g)].map(({ index, 0: word }) => {
            const range = document.createRange();
            range.setStart(text, index);
            range.setEnd(text, index + word.length);
            return Math.round(range.getBoundingClientRect().top);
          });
          return [...Map.groupBy(words, (top) => top).values()].map((line) => line.length);
        });
        if (lines.length > 1) expect.soft(lines.at(-1), `${width}px`).toBeGreaterThan(1);
      }
    });

    test(`no page scrolls sideways: ${path}`, async ({ page }) => {
      await page.goto(path);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(contentWidth, `${width}px`).toBeLessThanOrEqual(width);
      }
    });
  }

  test('inline code stays in one piece, and a very long one still fits a small phone', async ({ page }) => {
    const broken = () =>
      page.locator('.columns code').evaluateAll((codes) =>
        codes
          .filter((code) => {
            const range = document.createRange();
            range.selectNodeContents(code);
            return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1;
          })
          .map((code) => code.textContent),
      );
    await page.goto('/work/use-ai/');
    await page.locator('.columns p').first().evaluate((paragraph) => {
      paragraph.innerHTML =
        'It reads the <code>auth.json</code> file in <code>~/.codex</code> and every <code>~/.codex-*</code> folder, finds ' +
        'accounts in <code>~/.claude</code> and <code>~/.claude-*</code>, and calls what <code>/usage</code> calls.';
    });
    await expect(page.locator('.columns code')).toHaveCount(6);
    for (let width = 320; width <= 1440; width += 20) {
      await page.setViewportSize({ width, height: 900 });
      expect.soft(await broken(), `${width}px`).toEqual([]);
    }

    await page.setViewportSize({ width: 320, height: 900 });
    await page.locator('.columns code').first().evaluate((code) => {
      code.textContent = '~/Library/Application-Support/a-folder-with-a-very-long-name/config.json';
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('the whole index shows on the first screen of a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('.index')).toBeInViewport({ ratio: 1 });
  });
});
