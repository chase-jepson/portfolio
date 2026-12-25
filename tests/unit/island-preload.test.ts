import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, onTestFinished, test } from 'vitest';
import islandPreload, { islandScripts, preloadIslands, staticClosure, withModulePreloads } from '../../src/integrations/island-preload';

const ISLAND = '<astro-island uid="a" component-url="/_astro/App.js" renderer-url="/_astro/client.js" ssr></astro-island>';
const graph = new Map([
  ['_astro/App.js', ['_astro/Tabs.js', '_astro/preact.js']],
  ['_astro/Tabs.js', ['_astro/Popover.js']],
  ['_astro/Popover.js', ['_astro/Tabs.js']],
  ['_astro/client.js', ['_astro/preact.js']],
  ['_astro/preact.js', []],
]);
const page = (head: string, body = ISLAND) => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

describe('staticClosure', () => {
  test('follows imports at any depth, level by level, once each through a cycle', () => {
    expect(staticClosure(graph, ['_astro/App.js'])).toEqual(['_astro/App.js', '_astro/Tabs.js', '_astro/preact.js', '_astro/Popover.js']);
  });

  test('fails the build when an island names a file that the client build did not make', () => {
    expect(() => staticClosure(graph, ['_astro/Gone.js'])).toThrow('_astro/Gone.js is not a chunk of the client build');
  });
});

describe('islandScripts', () => {
  test('lists each component and renderer once, across islands', () => {
    expect(islandScripts(`${ISLAND}${ISLAND}`)).toEqual(['/_astro/App.js', '/_astro/client.js']);
  });

  test('finds nothing on a page without an island', () => {
    expect(islandScripts(page('', '<script>customElements.define("astro-island", X)</script>'))).toEqual([]);
  });
});

describe('withModulePreloads', () => {
  const LINK = '<link rel="modulepreload" href="/_astro/App.js">';

  test('puts the links before the first script that loads a file, after an inline one', () => {
    const head = '<script>theme()</script><link rel="stylesheet" href="/a.css"><script type="module" src="/_astro/page.js"></script>';
    expect(withModulePreloads(page(head), ['/_astro/App.js'])).toBe(page(head.replace('<script type="module"', `${LINK}<script type="module"`)));
  });

  test('puts the links at the end of <head> when no script there loads a file', () => {
    expect(withModulePreloads(page('<title>x</title>'), ['/_astro/App.js'])).toBe(page(`<title>x</title>${LINK}`));
  });

  test('fails on a page without </head>', () => {
    expect(() => withModulePreloads('<p>x</p>', ['/_astro/App.js'])).toThrow('no </head>');
  });
});

describe('preloadIslands', () => {
  test('preloads the static closure of every island script, renderer included', () => {
    const hrefs = [...preloadIslands(page(''), graph, '/').matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs).toEqual(['/_astro/App.js', '/_astro/client.js', '/_astro/Tabs.js', '/_astro/preact.js', '/_astro/Popover.js']);
  });

  test('leaves a page without an island as it was', () => {
    const html = page('<title>x</title>', '<p>x</p>');
    expect(preloadIslands(html, graph, '/')).toBe(html);
  });
});

describe('skip', () => {
  type BuildDone = (options: { dir: URL; logger: { info: () => void } }) => Promise<void>;
  async function builtSite() {
    const root = await mkdtemp(join(tmpdir(), 'island-preload-'));
    onTestFinished(() => rm(root, { recursive: true, force: true }));
    await mkdir(join(root, 'demos/x'), { recursive: true });
    await writeFile(join(root, 'demos/x/index.html'), page(''));
    return root;
  }
  const buildDone = (root: string, skip: string[]) =>
    (islandPreload({ skip }).hooks['astro:build:done'] as unknown as BuildDone)({ dir: pathToFileURL(`${root}/`), logger: { info: () => {} } });

  test('leaves a skipped page as it was', async () => {
    const root = await builtSite();
    await expect(buildDone(root, [])).rejects.toThrow('is not a chunk of the client build');
    await buildDone(root, ['/demos/x/']);
    expect(await readFile(join(root, 'demos/x/index.html'), 'utf8')).toBe(page(''));
  });

  test('fails the build when a skipped address is no longer a page', async () => {
    const root = await builtSite();
    await expect(buildDone(root, ['/demos/x/', '/demos/gone/'])).rejects.toThrow('no page to skip at /demos/gone/');
  });
});
