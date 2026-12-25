import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { GROUP_NAMES } from '../../src/data/work-groups';
import cards from '../../src/data/link-cards.json' with { type: 'json' };
import { ALL_PAGES, MISSING_PAGE, PROJECTS, WORK } from './helpers/pages';

const SITE = 'https://chasejepson.com';
const HOME_TITLE = 'Chase Jepson · Product Manager · Cannabis Retail Software';
const CARD = { width: 1200, height: 630 };
const MAX_CARD_BYTES = 80 * 1024;
const PAGE_MS = 5_000;
const MAX_ICON_BYTES = 8 * 1024;
const MAX_TITLE = 70;
const MAX_DESCRIPTION = 160;
const PERSON_ID = `${SITE}/about/#person`;
const ABOUT = `${SITE}/about/`;
const PROFILES = ['https://www.linkedin.com/in/chasejepson/', 'https://github.com/chase-jepson'];
const MAX_HOME_JSON_LD_BYTES = 300;
const PUBLIC_PAGES = ALL_PAGES.filter((path) => path !== MISSING_PAGE);

const meta = (page: Page, key: string) =>
  page.locator(`meta[property="${key}"], meta[name="${key}"]`).first().getAttribute('content');

type Node = Record<string, unknown>;

async function structuredData(page: Page): Promise<Node[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((text) => JSON.parse(text) as Node);
}

function nodesOf(value: unknown, type: string): Node[] {
  if (Array.isArray(value)) return value.flatMap((item) => nodesOf(item, type));
  if (!value || typeof value !== 'object') return [];
  const node = value as Node;
  return [...(node['@type'] === type ? [node] : []), ...Object.values(node).flatMap((item) => nodesOf(item, type))];
}

for (const path of ALL_PAGES) {
  test(`link preview tags are complete and absolute: ${path}`, async ({ page }) => {
    await page.goto(path);
    if (path === MISSING_PAGE) {
      await expect(page.locator('link[rel="canonical"], meta[property="og:url"]')).toHaveCount(0);
      expect(await meta(page, 'robots')).toBe('noindex');
    } else {
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toBe(`${SITE}${path}`);
      expect(await meta(page, 'og:url')).toBe(canonical);
    }
    expect(await meta(page, 'og:title')).toBe(await page.title());
    expect(await meta(page, 'og:description')).toBe(await meta(page, 'description'));
    expect(await meta(page, 'og:description')).not.toBe('');
    expect(await meta(page, 'og:type')).toBe('website');
    expect(await meta(page, 'og:site_name')).toBe('Chase Jepson');
    const card = (cards as Record<string, { image: string; title: string }>)[path];
    expect(await meta(page, 'og:image')).toBe(`${SITE}${card?.image ?? '/og.png'}`);
    if (card) expect(await meta(page, 'og:image:alt')).toContain(card.title);
    expect(await meta(page, 'og:image:width')).toBe(String(CARD.width));
    expect(await meta(page, 'og:image:height')).toBe(String(CARD.height));
    expect((await meta(page, 'og:image:alt'))!.length).toBeGreaterThan(10);
    expect(await meta(page, 'twitter:card')).toBe('summary_large_image');
  });
}

test('every page has a title and a description of its own', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'the same at every width');
  test.setTimeout(ALL_PAGES.length * PAGE_MS);
  const seen: { title: string; description: string | null }[] = [];
  for (const path of ALL_PAGES) {
    await page.goto(path);
    seen.push({ title: await page.title(), description: await meta(page, 'description') });
  }
  expect(seen.filter(({ title }) => title.length > MAX_TITLE)).toEqual([]);
  expect(seen.filter(({ description }) => description!.length > MAX_DESCRIPTION)).toEqual([]);
  expect(new Set(seen.map(({ title }) => title)).size).toBe(ALL_PAGES.length);
  expect(new Set(seen.map(({ description }) => description)).size).toBe(ALL_PAGES.length);
});

test('the home title says what Chase does', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(HOME_TITLE);
});

test('the home description names the title, the industry and the city', async ({ page }) => {
  await page.goto('/');
  expect(await meta(page, 'description')).toMatch(/^Chase Jepson, product manager for cannabis retail software, in Mexico City\./);
});

test('the preview image exists, is 1200x630, and stays small', async ({ request }) => {
  const response = await request.get('/og.png');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
  const bytes = await response.body();
  expect(bytes.length).toBeLessThanOrEqual(MAX_CARD_BYTES);
  expect(bytes.readUInt32BE(16)).toBe(CARD.width);
  expect(bytes.readUInt32BE(20)).toBe(CARD.height);
});

test('the two icons that browsers and phones ask for by name exist, and every page declares them', async ({ page, request }) => {
  const ico = await request.get('/favicon.ico');
  expect(ico.status()).toBe(200);
  expect(ico.headers()['content-type']).toMatch(/^image\/(x-icon|vnd\.microsoft\.icon)/);
  const icoBytes = await ico.body();
  expect([icoBytes.readUInt16LE(2), icoBytes.readUInt16LE(4), icoBytes[6], icoBytes[7]]).toEqual([1, 1, 32, 32]);
  const touch = await request.get('/apple-touch-icon.png');
  expect(touch.status()).toBe(200);
  expect(touch.headers()['content-type']).toContain('image/png');
  const touchBytes = await touch.body();
  expect([touchBytes.readUInt32BE(16), touchBytes.readUInt32BE(20)]).toEqual([180, 180]);
  expect(touchBytes[25]).toBe(2);
  expect(icoBytes.length + touchBytes.length).toBeLessThanOrEqual(MAX_ICON_BYTES);
  for (const path of ['/', MISSING_PAGE]) {
    await page.goto(path);
    await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute('href', '/favicon.ico');
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/favicon.svg');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
  }
});

test('robots.txt allows crawlers and demos are marked noindex by header', () => {
  expect(readFileSync('dist/robots.txt', 'utf8')).toMatch(/^User-agent: \*\nAllow: \/$/m);
  expect(readFileSync('dist/_headers', 'utf8')).toMatch(/^\/demos\/\*\n\s+X-Robots-Tag: noindex$/m);
});

test('robots.txt names the sitemap, and blocks nothing', async ({ request }) => {
  const robots = readFileSync('dist/robots.txt', 'utf8');
  expect(robots).toMatch(new RegExp(`^Sitemap: ${SITE}/sitemap\\.xml$`, 'm'));
  expect(robots).not.toMatch(/^Disallow:\s*\S/im);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()['content-type']).toMatch(/xml/);
});

test('the sitemap lists every public page by its canonical address, and nothing else', () => {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);
  expect(listed.toSorted()).toEqual(PUBLIC_PAGES.map((path) => `${SITE}${path}`).toSorted());
});

test('llms.txt is a plain map of every public page', async ({ request }) => {
  const response = await request.get('/llms.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^text\/plain/);
  const text = await response.text();
  expect(text).toMatch(/^# Chase Jepson\n\n> /);
  expect(text.split('\n')).toContain(
    `- [AI skills](${SITE}/skills/): Four Claude Code skills I designed and directed.`,
  );
  const facts = text.split('\n## ')[0]!;
  expect(facts).toContain('- Now: Product Manager at Treez, which makes point-of-sale software for cannabis retailers. At Treez since April 2021.');
  expect(facts).toMatch(/^- Before: POS Implementation Specialist II at Weedmaps; Inventory Manager at ShowGrow; .+ at Williston Financial Group\.$/m);
  expect(facts).toMatch(/^- Education: .+, Oregon State University\.$/m);
  expect(facts).toContain('linkedin.com/in/chasejepson');
  expect(facts.includes('- Consulting:')).toBe(SHOW_CONSULTING);
  const linked = [...text.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(([, url]) => url);
  const expected = [...PUBLIC_PAGES.filter((path) => path !== '/'), '/chase-jepson-resume.pdf'].map((path) => `${SITE}${path}`);
  expect(linked.toSorted()).toEqual(expected.toSorted());
});

test('Home gives each highlight once: a number, beside its label', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const strip = html.slice(html.indexOf('<dl'), html.indexOf('</dl>')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  expect(strip.match(/13% → 90%/g)).toHaveLength(1);
  expect(strip).toContain('of active stores on Catalog, in 11 months 13% → 90%');
  expect(strip).not.toContain('Competitive Pricing');
});

test('only the demos carry a noindex header', () => {
  const rules = readFileSync('dist/_headers', 'utf8').split(/\n(?=\S)/);
  const noindex = rules.filter((rule) => /X-Robots-Tag:.*noindex/i.test(rule)).map((rule) => rule.split('\n')[0]);
  expect(noindex).toEqual(['/demos/*']);
});

test('no public page asks to stay out of search', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'the same at every width');
  test.setTimeout(PUBLIC_PAGES.length * PAGE_MS);
  for (const path of PUBLIC_PAGES) {
    await page.goto(path);
    const robots = await page.locator('meta[name="robots" i], meta[name="googlebot" i]').evaluateAll((tags) =>
      tags.map((tag) => tag.getAttribute('content') ?? ''),
    );
    expect(robots.filter((content) => /noindex|none/i.test(content)), path).toEqual([]);
  }
});

for (const path of PUBLIC_PAGES) {
  test(`structured data is valid and names one person, by one @id: ${path}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'the same at every width');
    await page.goto(path);
    const blocks = await structuredData(page);
    expect(blocks.length).toBeGreaterThan(0);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    for (const block of blocks) {
      expect(block['@context']).toBe('https://schema.org');
      expect(typeof block['@type']).toBe('string');
      const address = block['@type'] === 'BreadcrumbList' ? (block.itemListElement as Node[]).at(-1)!.item : block.url;
      expect(address, 'the node is about this page').toBe(canonical);
    }
    const people = nodesOf(blocks, 'Person');
    expect(people.length, 'the page names the person').toBeGreaterThan(0);
    for (const person of people) {
      expect(person['@id']).toBe(PERSON_ID);
      expect(person.name).toBe('Chase Jepson');
      expect(person.url).toBe(ABOUT);
      if (path !== '/about/') expect(Object.keys(person).sort()).toEqual(['@id', '@type', 'name', 'url']);
    }
  });
}

const CREATIVE_WORK = ['@type', '@id', 'url', 'name', 'description', 'author', 'keywords', 'mainEntity', 'sourceOrganization'];
const SCHEMA_PROPERTIES: Record<string, string[]> = {
  WebSite: CREATIVE_WORK,
  WebPage: CREATIVE_WORK,
  CollectionPage: CREATIVE_WORK,
  ProfilePage: CREATIVE_WORK,
  CreativeWork: CREATIVE_WORK,
  Person: ['@type', '@id', 'url', 'name', 'description', 'jobTitle', 'worksFor', 'alumniOf', 'homeLocation', 'knowsAbout', 'sameAs'],
  Organization: ['@type', 'name', 'url', 'description'],
  CollegeOrUniversity: ['@type', 'name'],
  Place: ['@type', 'name', 'address'],
  PostalAddress: ['@type', 'addressLocality', 'addressCountry'],
  Service: ['@type', '@id', 'url', 'name', 'description', 'serviceType', 'provider'],
  ItemList: ['@type', 'itemListElement'],
  BreadcrumbList: ['@type', 'itemListElement'],
  ListItem: ['@type', 'position', 'name', 'item'],
};

const allNodes = (value: unknown): Node[] =>
  Array.isArray(value)
    ? value.flatMap(allNodes)
    : value && typeof value === 'object'
      ? [...('@type' in value ? [value as Node] : []), ...Object.values(value).flatMap(allNodes)]
      : [];

const JSON_LD_TAG = /<script[^>]*application\/ld\+json[^>]*>([^<]*)<\/script>/g;

test('every structured-data property is one that schema.org defines for its type', () => {
  const pages = PUBLIC_PAGES.map((path) => `dist${path}index.html`);
  const wrong: string[] = [];
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    const blocks = [...html.matchAll(JSON_LD_TAG)].map(([, text]) => JSON.parse(text!));
    if (blocks.length === 0) wrong.push(`${file}: no JSON-LD block found`);
    for (const node of allNodes(blocks)) {
      const type = String(node['@type']);
      const allowed = SCHEMA_PROPERTIES[type];
      if (!allowed) wrong.push(`${file}: type ${type} is not on the list`);
      for (const key of Object.keys(node).filter((key) => key !== '@context')) {
        if (allowed && !allowed.includes(key)) wrong.push(`${file}: ${type} has no property ${key}`);
      }
    }
  }
  expect(wrong).toEqual([]);
});

test('the About page is the profile of that person', async ({ page }) => {
  await page.goto('/about/');
  const [profile, ...others] = nodesOf(await structuredData(page), 'ProfilePage');
  expect(others).toEqual([]);
  const person = profile!.mainEntity as Node;
  expect(person['@id']).toBe(PERSON_ID);
  expect(person.jobTitle).toBe('Product Manager');
  expect(person.sameAs).toEqual(PROFILES);
  expect((person.knowsAbout as string[]).length).toBeGreaterThan(0);
  for (const profileUrl of PROFILES) await expect(page.locator(`a[href="${profileUrl}"]`).first()).toBeAttached();
});

test('the home page keeps its structured data to one small website node', async ({ page }) => {
  await page.goto('/');
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  expect(Buffer.byteLength(blocks[0]!)).toBeLessThanOrEqual(MAX_HOME_JSON_LD_BYTES);
  const site = JSON.parse(blocks[0]!) as Node;
  expect(site).toMatchObject({ '@type': 'WebSite', url: `${SITE}/`, name: 'Chase Jepson' });
  expect((site.author as Node)['@id']).toBe(PERSON_ID);
});

test('a project and a consulting page say where they stand in the site', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'the same at every width');
  const trail = async (path: string) => {
    await page.goto(path);
    const lists = (await structuredData(page)).filter((node) => node['@type'] === 'BreadcrumbList');
    expect(lists).toHaveLength(1);
    return (lists[0]!.itemListElement as Node[]).map(({ position, name, item }) => [position, name, item]);
  };
  expect(await trail('/work/weedy/')).toEqual([[1, 'Home', `${SITE}/`], [2, 'All work', `${SITE}/work/`], [3, 'Weedy', `${SITE}/work/weedy/`]]);
  expect(await trail('/work/use-ai/')).toEqual([[1, 'Home', `${SITE}/`], [2, 'Apps', `${SITE}/projects/`], [3, 'Use AI', `${SITE}/work/use-ai/`]]);
  if (!SHOW_CONSULTING) return;
  const [, hub, parent, last] = await trail('/consulting/rocketlane-setup/');
  expect([hub![2], parent![2], last![2]]).toEqual([`${SITE}/consulting/`, `${SITE}/consulting/internal-software-implementation/`, `${SITE}/consulting/rocketlane-setup/`]);
});

test('titles carry the name and what each page is about', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'the same at every width');
  await page.goto('/work/');
  await expect(page).toHaveTitle(/^Work: product management, implementation and data · Chase Jepson$/);
  await page.goto('/skills/');
  await expect(page).toHaveTitle('AI skills: Claude Code skills to manage agents · Chase Jepson');
  await page.goto('/about/');
  await expect(page).toHaveTitle('About Chase Jepson · Product manager in Mexico City');
  for (const { slug, data } of [...PROJECTS, ...WORK]) {
    await page.goto(`/work/${slug}/`);
    const topic = data.group ? GROUP_NAMES[data.group] : 'Personal project';
    await expect(page, slug).toHaveTitle(`${data.searchTitle ?? data.title} · ${topic} · Chase Jepson`);
  }
});

for (const { slug, data } of [...PROJECTS, ...WORK]) {
  test(`a project page credits the person, in words and in data: ${slug}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'the same at every width');
    await page.goto(`/work/${slug}/`);
    const credit = page.locator('.meta-row').getByRole('link', { name: 'Chase Jepson' });
    await expect(credit).toBeVisible();
    await expect(credit).toHaveAttribute('href', '/about/');
    const [work] = nodesOf(await structuredData(page), 'CreativeWork');
    expect(work).toMatchObject({ name: data.title, description: data.summary });
    expect((work!.author as Node)['@id']).toBe(PERSON_ID);
  });
}
