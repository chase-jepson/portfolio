import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from '@playwright/test';
import { listFiles } from './dist-files';

const DIST = 'dist';
const SITE = 'http://site';
const SLOW_DEMOS = ['/demos/prompt-to-product/index.html', '/demos/help-inside-the-app/index.html'];
const CHIDO = '/demos/chido/index.html';
const CHIDO_LAZY_TABS = ['ScenariosTab', 'GamesTab', 'ReviewTab', 'ProfileTab'];
const NOT_PRELOADED = '/demos/bulk-price-update/index.html';

const STATIC_IMPORT = /(?<![\w$.])(?:import|export)\s*(?:[\w$*{},\s]*?\bfrom\s*)?"(\.{1,2}\/[^"]+\.js)"/g;
const DYNAMIC_IMPORT = /(?<![\w$.])import\(\s*["'`](\.{1,2}\/[^"'`]+\.js)["'`]\s*\)/g;
const ISLAND = /<astro-island\s[^>]*>/g;
const ISLAND_SCRIPT = /\s(?:component|renderer|before-hydration)-url="([^"]+)"/g;
const MODULE_PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/g;
const FIRST_PAINT = /<link\b[^>]*\brel="(?:stylesheet|preload)"[^>]*>/g;
const SCRIPT_FILE = /<script\b[^>]*\ssrc=/;

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'built files do not depend on width'));

const readBuilt = (urlPath: string) => readFileSync(join(DIST, urlPath), 'utf8');

const importsOf = (urlPath: string, pattern: RegExp) =>
  [...readBuilt(urlPath).matchAll(pattern)].map(([, specifier]) => new URL(specifier!, `${SITE}${urlPath}`).pathname);

function staticClosure(entries: readonly string[]): Set<string> {
  const found = new Set<string>();
  const visit = (file: string): void => {
    if (found.has(file)) return;
    found.add(file);
    importsOf(file, STATIC_IMPORT).forEach(visit);
  };
  entries.forEach(visit);
  return found;
}

interface IslandPage {
  page: string;
  head: string;
  entries: string[];
  preloads: string[];
}

function islandPages(): IslandPage[] {
  return listFiles(DIST)
    .filter((file) => file.endsWith('.html'))
    .flatMap((file) => {
      const html = readFileSync(file, 'utf8');
      const islands = html.match(ISLAND) ?? [];
      if (islands.length === 0) return [];
      const entries = [...new Set(islands.flatMap((tag) => [...tag.matchAll(ISLAND_SCRIPT)].map(([, url]) => url!)))];
      const head = html.slice(0, html.indexOf('</head>'));
      const preloads = (head.match(MODULE_PRELOAD) ?? []).map((link) => /\bhref="([^"]+)"/.exec(link)?.[1] ?? link);
      return [{ page: `/${relative(DIST, file)}`, head, entries, preloads }];
    });
}

const pageOf = (pages: IslandPage[], page: string) => {
  const found = pages.find((candidate) => candidate.page === page);
  if (!found) throw new Error(`${page} has no island`);
  return found;
};

test('every file in each island\'s static import closure has a modulepreload link in <head>', () => {
  const pages = islandPages();
  expect(pages.map(({ page }) => page)).toEqual(expect.arrayContaining([...SLOW_DEMOS, CHIDO]));

  const missing = pages.filter(({ page }) => page !== NOT_PRELOADED).flatMap(({ page, entries, preloads }) =>
    [...staticClosure(entries)].filter((file) => !preloads.includes(file)).map((file) => `${page}: ${file}`));
  expect(missing).toEqual([]);

  const { entries } = pageOf(pages, SLOW_DEMOS[0]!);
  const direct = new Set(entries.flatMap((entry) => [entry, ...importsOf(entry, STATIC_IMPORT)]));
  expect([...staticClosure(entries)].filter((file) => !direct.has(file)).length).toBeGreaterThan(0);
});

test('no file that loads only through a dynamic import is preloaded', () => {
  const pages = islandPages();
  const lazyOnly = ({ entries }: IslandPage) => {
    const eager = staticClosure(entries);
    const lazyEntries = [...eager].flatMap((file) => importsOf(file, DYNAMIC_IMPORT));
    return [...staticClosure(lazyEntries)].filter((file) => !eager.has(file));
  };

  const chidoLazy = lazyOnly(pageOf(pages, CHIDO)).map((file) => file.split('/').at(-1)!.split('.')[0]);
  expect(chidoLazy).toEqual(expect.arrayContaining(CHIDO_LAZY_TABS));

  const preloadedLazy = pages.flatMap((island) => {
    const lazy = new Set(lazyOnly(island));
    return island.preloads.filter((file) => lazy.has(file)).map((file) => `${island.page}: ${file}`);
  });
  expect(preloadedLazy).toEqual([]);

  const extra = pages.flatMap(({ page, entries, preloads }) => {
    const eager = staticClosure(entries);
    return preloads.filter((file, index) => !eager.has(file) || preloads.indexOf(file) !== index).map((file) => `${page}: ${file}`);
  });
  expect(extra).toEqual([]);
});

test('the preloads come after the styles and fonts in <head>, and before any script there that loads a file', () => {
  const scriptFile = (head: string) => head.search(SCRIPT_FILE);
  const pages = islandPages();
  const withScript = pages.filter(({ head }) => scriptFile(head) !== -1);
  expect(withScript.map(({ page }) => page).filter((page) => page.startsWith('/demos/'))).toEqual([]);

  const misplaced = pages.flatMap(({ page, head }) => {
    const preloads = [...head.matchAll(MODULE_PRELOAD)].map(({ index }) => index);
    const lastFirstPaint = Math.max(-1, ...[...head.matchAll(FIRST_PAINT)].map(({ index }) => index));
    const firstScript = scriptFile(head);
    const isAfterPaint = Math.min(...preloads) > lastFirstPaint;
    const isBeforeScripts = firstScript === -1 || Math.max(...preloads) < firstScript;
    return isAfterPaint && isBeforeScripts ? [] : [page];
  });
  expect(misplaced).toEqual([]);
});

test('bulk-price-update has its island but no preloads, so its first and later loads stay within 112,640 B', () => {
  const { entries, preloads } = pageOf(islandPages(), NOT_PRELOADED);
  expect(entries.length).toBeGreaterThan(0);
  expect(preloads).toEqual([]);
});
