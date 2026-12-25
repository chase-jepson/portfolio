import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { SHOW_CONSULTING } from '../src/data/consulting-switch.ts';
import { SERVICE_LIST } from '../src/data/services.ts';
import { curlAll } from '../src/lib/curly.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONSULTING_TEMPLATE = 'src/pages/consulting/[...page].astro';
const FRONT_MATTER = /^---\n([\s\S]*?)\n---$/m;

export function contentEntries(root = ROOT) {
  const folder = join(root, 'src/content/projects');
  return readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({
      slug: file.slice(0, -'.md'.length),
      ...curlAll(parse(readFileSync(join(folder, file), 'utf8').match(FRONT_MATTER)[1])),
    }));
}

function fixedPages(root) {
  return readdirSync(join(root, 'src/pages'), { recursive: true })
    .map((file) => file.split('\\').join('/'))
    .filter((file) => file.endsWith('.astro') && !/^demos\/|^404\.|\[/.test(file))
    .map((file) => `/${file.replace(/(index)?\.astro$/, '')}/`.replace(/\/+$/, '/'))
    .sort();
}

function consultingPages(root) {
  if (!SHOW_CONSULTING || !existsSync(join(root, CONSULTING_TEMPLATE))) return [];
  const slugs = [...SERVICE_LIST.map(({ id }) => id), 'rocketlane-setup'];
  return ['/consulting/', ...slugs.map((slug) => `/consulting/${slug}/`)];
}

export function sitePages(root = ROOT) {
  return [...fixedPages(root), ...consultingPages(root), ...contentEntries(root).map(({ slug }) => `/work/${slug}/`)];
}
