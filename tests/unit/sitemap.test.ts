import { expect, test } from 'vitest';
import { sitemapPaths, sitemapXml } from '../../scripts/sitemap.mjs';

const ORIGIN = 'https://chasejepson.com';
const BUILT = ['work/use-ai/', '', '404/', 'demos/use-ai/', 'about/', 'demos/landrace/data/stores.json/', 'consulting/'];
const HTML_PAGES = new Set(['', 'work/use-ai/', '404/', 'demos/use-ai/', 'about/', 'consulting/']);
const isHtmlPage = (name: string) => HTML_PAGES.has(name);

test('lists the public pages in order, without the 404 page, the demos, and data files', () => {
  expect(sitemapPaths(BUILT, isHtmlPage)).toEqual(['/', '/about/', '/consulting/', '/work/use-ai/']);
});

test('writes one absolute address per page', () => {
  expect(sitemapXml(ORIGIN, ['/', '/about/'])).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      '<url><loc>https://chasejepson.com/</loc></url>\n' +
      '<url><loc>https://chasejepson.com/about/</loc></url>\n' +
      '</urlset>\n',
  );
});

test('escapes the characters that XML reserves', () => {
  expect(sitemapXml(ORIGIN, ['/a&b/'])).toContain('<loc>https://chasejepson.com/a&amp;b/</loc>');
});
