import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkBudgets, measurePage } from '../../scripts/check-budgets.mjs';
import { AT_LOAD, demoWeight } from '../e2e/helpers/demo-weight';

const fixture = (name: string) => join(import.meta.dirname, '..', 'fixtures', name);
const REAL = { home: 50 * 1024, page: 60 * 1024, scene: 30 * 1024 };
const REGULAR = '_astro/jost-400.C4OWsF7q.woff2';
const ITALIC = '_astro/jost-400-italic.Q-QcjZYq.woff2';
const BOLD = '_astro/jost-600.DYdXNf0t.woff2';
const FONT_BYTES = 6000;

function distWith(files: Record<string, string | Buffer>): string {
  const dir = mkdtempSync(join(tmpdir(), 'budgets-'));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

const face = (source: string) => `@font-face{font-family:Jost;src:url(${source})}`;
const fontFile = Buffer.alloc(FONT_BYTES);

describe('checkBudgets', () => {
  test('passes a small page', async () => {
    const result = await checkBudgets(fixture('budget-pass'), REAL);
    expect(result).toEqual({ ok: true, failures: [], notes: [] });
  });

  test('fails a home page over budget and names index.html', async () => {
    const result = await checkBudgets(fixture('budget-fail'), REAL);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('index.html');
  });

  test('fails when a font file is in dist', async () => {
    const result = await checkBudgets(fixture('budget-fonts'), REAL);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toMatch(/font/i);
  });

  test('allows the named Jost files', async () => {
    const dist = distWith({
      'index.html': `<style>${[REGULAR, ITALIC, BOLD].map((file) => face(`/${file}`)).join('')}</style>`,
      [REGULAR]: fontFile,
      [ITALIC]: fontFile,
      [BOLD]: fontFile,
    });
    expect(await checkBudgets(dist, REAL)).toEqual({ ok: true, failures: [], notes: [] });
  });

  test.each(['_astro/jost-700.C4OWsF7q.woff2', 'fonts/jost-400.woff2', '_astro/jost-400.C4OWsF7q.ttf'])(
    'fails on a font that is not on the list: %s',
    async (file) => {
      const { ok, failures } = await checkBudgets(distWith({ 'index.html': '<p>Hi</p>', [file]: fontFile }), REAL);
      expect(ok).toBe(false);
      expect(failures.join('\n')).toContain(file);
    },
  );

  test.each(['https://fonts.example/jost-400.C4OWsF7q.woff2', '//fonts.example/a', 'data:font/woff2;base64,AAAA'])(
    'fails when a page loads a font from anywhere else: %s',
    async (source) => {
      const { ok, failures } = await checkBudgets(distWith({ 'index.html': `<style>${face(source)}</style>` }), REAL);
      expect(ok).toBe(false);
      expect(failures.join('\n')).toMatch(/index\.html.*font/i);
    },
  );

  describe.each(['roboto-400', 'roboto-500', 'roboto-600', 'roboto-700', 'open-sans-400', 'open-sans-600', 'hanken-grotesk'])('the demo font %s', (name) => {
    const font = `_astro/${name}.C4OWsF7q.woff2`;
    const fontFace = `@font-face{font-family:Demo;src:url(/${font})}`;
    const demo = {
      'demos/a/index.html': '<link rel="stylesheet" href="/_astro/kit.css">',
      '_astro/kit.css': fontFace,
      [font]: fontFile,
    };

    test('passes on a demo page, also when a page of the site shows that demo in a frame', async () => {
      const dist = distWith({ 'index.html': '<p>Hi</p>', 'work/a/index.html': '<iframe data-src="/demos/a/"></iframe>', ...demo });
      expect(await checkBudgets(dist, REAL)).toEqual({ ok: true, failures: [], notes: [] });
    });

    test.each<[string, Record<string, string>]>([
      ['its own styles', { 'about/index.html': `<style>${fontFace}</style>` }],
      ['a stylesheet that a demo uses too', { 'about/index.html': '<link rel="stylesheet" href="/_astro/kit.css">' }],
      ['a preload', { 'about/index.html': `<link rel="preload" href="/${font}" as="font" crossorigin>` }],
      [
        'a stylesheet that a script loads on a click',
        {
          'about/index.html': '<script type="module" src="/_astro/about.js"></script>',
          '_astro/about.js': 'button.onclick=()=>load(()=>import("./part.js"),["_astro/part.js","_astro/kit.css"])',
          '_astro/part.js': 'export{}',
        },
      ],
      [
        'a script that a script loads on a click',
        {
          'about/index.html': '<script type="module">import "/_astro/about.js"</script>',
          '_astro/about.js': 'button.onclick=()=>import("./part.js")',
          '_astro/part.js': 'import("./kit.css.js");const css=["_astro/kit.css"]',
        },
      ],
    ])('fails when a page outside /demos/ loads it through %s', async (_, page) => {
      const { ok, failures } = await checkBudgets(distWith({ 'index.html': '<p>Hi</p>', ...demo, ...page }), REAL);
      expect(ok).toBe(false);
      expect(failures).toEqual([`about/index.html: loads /${font}, a font that only pages under /demos/ may load`]);
    });
  });

  test.each(['_astro/roboto-900.C4OWsF7q.woff2', '_astro/open-sans-700.C4OWsF7q.woff2', 'demos/kit/roboto-400.woff2', '_astro/material-symbols.C4OWsF7q.woff2'])(
    'fails on a demo font that is not on the list: %s',
    async (file) => {
      const { ok, failures } = await checkBudgets(distWith({ 'index.html': '<p>Hi</p>', [file]: fontFile }), REAL);
      expect(ok).toBe(false);
      expect(failures.join('\n')).toContain(file);
    },
  );

  test.each([
    ['a stylesheet', '<link rel="stylesheet" href="https://fonts.example/css2?family=Lora">'],
    ['a preload', '<link rel="preload" as="font" href="//fonts.example/lora.woff2" crossorigin>'],
    ['an @import with url()', '<style>@import url("https://fonts.example/css2?family=Lora");</style>'],
    ['an @import without url()', "<style>@import 'https://fonts.example/css2?family=Lora';</style>"],
    ['a script', '<script src="https://cdn.example/a.js"></script>'],
    ['an image', '<img src="https://cdn.example/a.jpg" alt="">'],
    ['a style attribute', '<p style="background:url(https://cdn.example/a.jpg)">Hi</p>'],
  ])('fails when a page loads %s from another host', async (_, html) => {
    const { ok, failures } = await checkBudgets(distWith({ 'index.html': html }), REAL);
    expect(ok).toBe(false);
    expect(failures.join('\n')).toMatch(/index\.html: loads .*\.example/);
  });

  test.each([
    ['_astro/page.css', '@import "https://fonts.example/css2?family=Lora";'],
    ['_astro/page.js', 'sheet.textContent = "@import url(https://fonts.example/css2?family=Lora)";'],
    ['demos/corc/index.html', '<link rel="stylesheet" href="https://fonts.example/css2?family=Lora">'],
  ])('fails when any other file loads from another host: %s', async (file, content) => {
    const { ok, failures } = await checkBudgets(distWith({ 'index.html': '<p>Hi</p>', [file]: content }), REAL);
    expect(ok).toBe(false);
    expect(failures.join('\n')).toMatch(new RegExp(`^${file}: loads .*fonts\\.example`, 'm'));
  });

  test.each([
    ['a script that makes its own font', { '_astro/a.js': `new FontFace('Lora', 'url(data:font/woff2;base64,AAAA)')` }],
    ['a script that makes a font from a file', { '_astro/a.js': `const F = window.FontFace; new F('Lora', 'url(/lora.bin)')` }],
    ['a preload with the font inside', { 'index.html': '<link rel="preload" as="font" href="data:font/woff2;base64,AAAA">' }],
    ['a font under its older name', { '_astro/a.css': 'a{--f:"data:application/x-font-woff;base64,AAAA"}' }],
    ['a stylesheet with its rules inside the address', { 'index.html': '<link rel="stylesheet" href="data:text/css;base64,AAAA">' }],
  ])('fails on %s', async (_, files) => {
    const { ok, failures } = await checkBudgets(distWith({ 'index.html': '<p>Hi</p>', ...files }), REAL);
    expect(ok).toBe(false);
    expect(failures.join('\n')).toMatch(/font/i);
  });

  test('allows links that load nothing, and images inside the page', async () => {
    const html = `<link rel="canonical" href="https://chase.example/"><meta property="og:image" content="https://chase.example/og.png">
      <a href="https://linkedin.example/">LinkedIn</a><img src="data:image/gif;base64,R0lGOD" alt=""><p style="color:red">Hi</p>`;
    expect(await checkBudgets(distWith({ 'index.html': html }), REAL)).toEqual({ ok: true, failures: [], notes: [] });
  });

  test('fails when an image pushes a page over its limit', async () => {
    const dist = distWith({ 'index.html': '<img src="/photo.jpg" alt="">', 'photo.jpg': Buffer.alloc(51 * 1024) });
    const { ok, failures } = await checkBudgets(dist, REAL);
    expect(ok).toBe(false);
    expect(failures.join('\n')).toMatch(/index\.html.*over/);
  });

  test('reports lazy images apart from the limit', async () => {
    const dist = distWith({ 'index.html': '<img src="/photo.jpg" alt="" loading="lazy">', 'photo.jpg': Buffer.alloc(51 * 1024) });
    const { ok, failures, notes } = await checkBudgets(dist, REAL);
    expect({ ok, failures }).toEqual({ ok: true, failures: [] });
    expect(notes).toEqual([expect.stringMatching(/index\.html: 51\.0 KB more in 1 lazy image/)]);
  });

  test('fails when the fonts push a page over its limit', async () => {
    const dist = distWith({
      'index.html': `<style>${face(`/${REGULAR}`)}</style>`,
      [REGULAR]: fontFile,
    });
    const { ok, failures } = await checkBudgets(dist, { ...REAL, home: FONT_BYTES, page: FONT_BYTES });
    expect(ok).toBe(false);
    expect(failures.join('\n')).toMatch(/index\.html.*over/);
  });

  describe('a preview scene', () => {
    const scene = 'demos/previews/lamp/index.html';
    const page = `<style>${face(`/${REGULAR}`)}</style><img src="/lamp.webp" alt="">`;
    const distOf = (imageBytes: number) =>
      distWith({ 'index.html': '<p>Hi</p>', [scene]: page, [REGULAR]: fontFile, 'lamp.webp': Buffer.alloc(imageBytes) });

    test('is weighed apart from the pages, without the site fonts that the page around it has', async () => {
      const { ok, notes } = await checkBudgets(distOf(29 * 1024), REAL);
      expect(ok).toBe(true);
      expect(notes).toEqual([expect.stringMatching(/^demos\/previews\/lamp\/index\.html: 29\.\d KB, .*limit 30\.0 KB/)]);
    });

    test('fails over its own limit', async () => {
      const { ok, failures } = await checkBudgets(distOf(31 * 1024), REAL);
      expect(ok).toBe(false);
      expect(failures.join('\n')).toMatch(/demos\/previews\/lamp.*over the 30\.0 KB budget/);
    });
  });

  test('does not count files under demos/', async () => {
    const tiny = { ...REAL, home: 2 * 1024, page: 2 * 1024 };
    const result = await checkBudgets(fixture('budget-demos'), tiny);
    expect(result).toEqual({ ok: true, failures: [], notes: [] });
  });

  test('counts scripts that a script imports', async () => {
    const tiny = { ...REAL, home: 2 * 1024, page: 2 * 1024 };
    const result = await checkBudgets(fixture('budget-imports'), tiny);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('index.html');
  });

  test('counts files that an inline module script imports', async () => {
    const tiny = { ...REAL, home: 2 * 1024, page: 2 * 1024 };
    const result = await checkBudgets(fixture('budget-inline'), tiny);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('index.html');
  });

  test('fails when dist has no pages', async () => {
    const result = await checkBudgets(fixture('budget-empty'), REAL);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toMatch(/no pages/i);
  });

  test('fails when dist is missing', async () => {
    const missing = join(mkdtempSync(join(tmpdir(), 'budgets-')), 'dist');
    const result = await checkBudgets(missing, REAL);
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toMatch(/missing|not found/i);
  });
});

describe('demoWeight', () => {
  test('counts the inline module dependency, not just the 86-byte HTML', async () => {
    const dist = fixture('budget-inline');
    const { bytes } = await measurePage(dist, 'index.html');
    expect(bytes).toBeGreaterThan(3000);
    const { gzipBytes, files } = await demoWeight(dist, 'index.html', { ready: AT_LOAD });
    expect(files).toEqual(['/index.html', '/dep.js']);
    expect(gzipBytes).toBeGreaterThan(2500);
  });

  test('counts a font that the first screen uses, once, and not a font that is only declared', async () => {
    const dist = distWith({
      'demos/index.html': [
        '<link rel="stylesheet" href="./app.css">',
        '<link rel="preload" href="./used.woff2" as="font" type="font/woff2" crossorigin>',
        '<p style="font-family:Used">Hi</p>',
      ].join(''),
      'demos/app.css': '@font-face{font-family:Used;src:url(./used.woff2)}@font-face{font-family:Unused;src:url(./unused.woff2)}',
      'demos/used.woff2': fontFile,
      'demos/unused.woff2': fontFile,
    });
    const { gzipBytes, files } = await demoWeight(dist, 'demos/index.html', { ready: AT_LOAD });
    expect(files.toSorted()).toEqual(['/demos/app.css', '/demos/index.html', '/demos/used.woff2']);
    expect(gzipBytes).toBeGreaterThan(FONT_BYTES);
    expect(gzipBytes).toBeLessThan(FONT_BYTES + 500);
  });

  test('counts a chunk that a script imports at run time, before the demo says it is ready', async () => {
    const dist = distWith({
      'demos/index.html': '<main id="demo">Hi</main><script type="module" src="./start.js"></script>',
      'demos/start.js': 'await import("./view.js"); document.getElementById("demo").dataset.ready = "true";',
      'demos/view.js': 'export const view = "the first screen";',
    });
    const { files } = await demoWeight(dist, 'demos/index.html');
    expect(files.toSorted()).toEqual(['/demos/index.html', '/demos/start.js', '/demos/view.js']);
  });
});

describe('measurePage', () => {
  test('sums the page and its stylesheet', async () => {
    const { bytes, files } = await measurePage(fixture('budget-pass'), 'index.html');
    expect(files).toEqual(['/index.html', '/style.css']);
    expect(bytes).toBeGreaterThan(500);
  });

  test('counts each font and each image in the styles once, at its real size', async () => {
    const page = `<link rel="preload" href="/${REGULAR}" as="font" crossorigin><style>${face(`/${REGULAR}`)}</style>`;
    const dist = distWith({
      'index.html': `${page}<link rel="stylesheet" href="/_astro/page.css">`,
      '_astro/page.css': `${face('./jost-400-italic.Q-QcjZYq.woff2')}i{background:url("/_astro/frog.webp")}`,
      '_astro/frog.webp': fontFile,
      [REGULAR]: fontFile,
      [ITALIC]: fontFile,
    });
    const { bytes, files } = await measurePage(dist, 'index.html');
    expect(files.toSorted()).toEqual(
      ['/index.html', '/_astro/page.css', '/_astro/frog.webp', `/${REGULAR}`, `/${ITALIC}`].toSorted(),
    );
    expect(bytes).toBeGreaterThan(3 * FONT_BYTES);
    expect(bytes).toBeLessThan(3 * FONT_BYTES + 1000);
  });

  const images = { 'small.webp': Buffer.alloc(5000), 'large.webp': Buffer.alloc(20_000), 'huge.jpg': Buffer.alloc(80_000) };
  test.each([
    ['an image', '<img src="/small.webp" alt="">', ['/small.webp']],
    ['an image after a tricky text', '<img alt="a > b" src="/small.webp">', ['/small.webp']],
    ['the largest size in a srcset', '<img src="/small.webp" srcset="/small.webp 480w, /large.webp 960w" alt="">', ['/large.webp']],
    ['a srcset with no spaces after its commas', '<img srcset="/small.webp 1x,/large.webp 2x" alt="">', ['/large.webp']],
    [
      'the largest file of a picture',
      '<picture><source srcset="/small.webp" type="image/webp"><img src="/huge.jpg" alt=""></picture>',
      ['/huge.jpg'],
    ],
    ['a source outside a picture', '<video poster="/small.webp"><source src="/huge.jpg"></video>', ['/huge.jpg', '/small.webp']],
    ['two images', '<img src="/small.webp" alt=""><img src="/large.webp" alt="">', ['/large.webp', '/small.webp']],
    ['a style attribute', '<p style="background:url(&quot;/small.webp&quot;)">Hi</p>', ['/small.webp']],
    ['a preload with sizes', '<link rel="preload" as="image" imagesrcset="/small.webp 1x, /large.webp 2x">', ['/large.webp']],
  ])('counts %s', async (_, html, expected) => {
    const { bytes, files, lazy } = await measurePage(distWith({ 'index.html': html, ...images }), 'index.html');
    expect(files.filter((file) => file !== '/index.html').toSorted()).toEqual(expected);
    expect(lazy).toEqual([]);
    const imageBytes = expected.reduce((sum, file) => sum + images[file.slice(1) as keyof typeof images].length, 0);
    expect(bytes).toBeGreaterThan(imageBytes);
    expect(bytes).toBeLessThan(imageBytes + 500);
  });

  test('counts the images in a stylesheet that another one imports', async () => {
    const dist = distWith({
      'index.html': '<link rel="stylesheet" href="/a.css">',
      'a.css': '@import "./b.css";',
      'b.css': 'p{background:url(small.webp)}',
      ...images,
    });
    const { files } = await measurePage(dist, 'index.html');
    expect(files).toEqual(['/index.html', '/a.css', '/b.css', '/small.webp']);
  });

  test('lists lazy images apart, unless the page also loads them at once', async () => {
    const html = `<img src="/small.webp" alt=""><img src="/small.webp" alt="" loading="lazy">
      <picture><source srcset="/large.webp"><img src="/huge.jpg" alt="" loading="lazy"></picture>`;
    const { files, lazy } = await measurePage(distWith({ 'index.html': html, ...images }), 'index.html');
    expect(files).toEqual(['/index.html', '/small.webp']);
    expect(lazy).toEqual([{ file: '/huge.jpg', bytes: 80_000 }]);
  });

  test('names an image that is not in the build', async () => {
    await expect(measurePage(distWith({ 'index.html': '<img src="/gone.webp" alt="">' }), 'index.html')).rejects.toThrow('/gone.webp');
  });

  test('follows imports and skips demos', async () => {
    const { files } = await measurePage(fixture('budget-imports'), 'index.html');
    expect(files).toEqual(['/index.html', '/main.js', '/dep.js']);
    const demos = await measurePage(fixture('budget-demos'), 'index.html');
    expect(demos.files).toEqual(['/index.html']);
  });
});
