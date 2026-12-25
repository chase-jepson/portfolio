import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';

const NOT_LISTED = /^(demos\/|404\/)/;
const XML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

export function sitemapPaths(pageNames, isHtmlPage) {
  return pageNames
    .filter((name) => !NOT_LISTED.test(name) && isHtmlPage(name))
    .map((name) => `/${name}`)
    .toSorted();
}

export function sitemapXml(origin, paths) {
  const escape = (text) => text.replace(/[&<>"']/g, (character) => XML_ESCAPES[character]);
  const urls = paths.map((path) => `<url><loc>${escape(`${origin}${path}`)}</loc></url>\n`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`;
}

export default function sitemap() {
  let origin = '';
  return {
    name: 'sitemap',
    hooks: {
      'astro:config:done': ({ config }) => {
        if (!config.site) throw new Error('the sitemap needs `site` in astro.config.mjs');
        origin = new URL(config.site).origin;
      },
      'astro:build:done': async ({ pages, dir, logger }) => {
        const isHtmlPage = (name) => existsSync(new URL(`${name}index.html`, dir));
        const paths = sitemapPaths(pages.map(({ pathname }) => pathname), isHtmlPage);
        await writeFile(new URL('sitemap.xml', dir), sitemapXml(origin, paths));
        logger.info(`sitemap.xml lists ${paths.length} pages`);
      },
    },
  };
}
