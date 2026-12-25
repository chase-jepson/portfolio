import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { headersFor, parseRules } from './header-rules.ts';
import { SHARED_HEADERS, hashOf, manifestOf, type Manifest } from './receipt.ts';
import { sideBySide, type Step } from './steps.ts';

export const SITE = 'https://chasejepson.com';
const AT_ONCE = 16;
const TIMEOUT_MS = 20_000;
const MAX_SHOWN = 12;
const NO_PAGE = '/no-such-page-for-the-live-check/';
const NOT_SERVED = new Set(['_headers', '_redirects', '.assetsignore', SHARED_HEADERS]);
const FORM = '/api/project-inquiry/';
const CRAWLERS = ['Googlebot/2.1', 'bingbot/2.0', 'GPTBot/1.2', 'OAI-SearchBot/1.0', 'ClaudeBot/1.0', 'PerplexityBot/1.0'];
const REFUSE_SCRIPTS = /^https:\/\/(?:www\.)?(?:linkedin|mjbizdaily)\.com\//;

export interface Context {
  origin: string;
  dist: string;
  files: Manifest;
}

export const addressOf = (file: string): string => (file === '404.html' ? NO_PAGE : `/${file.replace(/(^|\/)index\.html$/, '$1')}`);

const { ACCESS_ID, ACCESS_SECRET } = process.env;
const PASS: Record<string, string> = ACCESS_ID && ACCESS_SECRET ? { 'cf-access-client-id': ACCESS_ID, 'cf-access-client-secret': ACCESS_SECRET } : {};
const passFor = (url: string) => (new URL(url).origin === SITE ? PASS : {});

const get = (url: string, { headers, ...init }: RequestInit = {}) =>
  fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { ...(headers as Record<string, string>), ...passFor(url) }, ...init });

async function checkEach<Item>(items: readonly Item[], check: (item: Item) => Promise<string | null>): Promise<void> {
  if (items.length === 0) throw new Error('there was nothing to check');
  const queue = [...items];
  const problems: string[] = [];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      const problem = await check(item).catch((error: Error) => `${String(item)}: ${error.message}`);
      if (problem) problems.push(problem);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  fail(problems);
}

function fail(problems: readonly (string | null | false)[]): void {
  const real = problems.filter((problem): problem is string => Boolean(problem));
  const more = real.length > MAX_SHOWN ? [`and ${real.length - MAX_SHOWN} more`] : [];
  if (real.length > 0) throw new Error([...real.slice(0, MAX_SHOWN), ...more].join('\n     '));
}

const read = ({ dist }: Context, file: string) => readFileSync(join(dist, file), 'utf8');
const pagesOf = ({ files }: Context) => Object.keys(files).filter((file) => file.endsWith('.html'));

async function files(context: Context): Promise<void> {
  const rules = parseRules(read(context, '_headers'));
  await checkEach(Object.keys(context.files).filter((file) => !NOT_SERVED.has(file)), async (file) => {
    const address = addressOf(file);
    const response = await get(`${context.origin}${address}`);
    const expected = file === '404.html' ? 404 : 200;
    if (response.status !== expected) return `${address}: status ${response.status}, not ${expected}`;
    if (hashOf(new Uint8Array(await response.arrayBuffer())) !== context.files[file]) return `${address}: other bytes than the build`;
    const wrong = Object.entries(headersFor(rules, address)).filter(([name, value]) => response.headers.get(name) !== value);
    return wrong.length > 0 ? `${address}: wrong ${wrong.map(([name]) => name).join(', ')}` : null;
  });
}

async function types({ origin, files }: Context): Promise<void> {
  const font = Object.keys(files).find((file) => file.endsWith('.woff2'));
  const wanted: [string, RegExp][] = [
    [`/${font}`, /^font\/woff2/], ['/og.png', /^image\/png/], ['/sitemap.xml', /xml/], ['/robots.txt', /^text\/plain/], ['/llms.txt', /^text\/plain/], ['/chase-jepson-resume.pdf', /^application\/pdf/], ['/', /^text\/html/],
  ];
  await checkEach(wanted, async ([address, type]) => {
    const found = (await get(`${origin}${address}`)).headers.get('content-type') ?? 'no type';
    return type.test(found) ? null : `${address}: ${found}`;
  });
}

async function addresses(context: Context): Promise<void> {
  const listed = [...read(context, 'sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, address]) => address!);
  const pages = pagesOf(context).filter((file) => !file.startsWith('demos/') && file !== '404.html');
  const expected = pages.map((file) => `${SITE}${addressOf(file)}`);
  const canonical = (file: string) => /<link rel="canonical" href="([^"]+)"/.exec(read(context, file))?.[1];
  const about = await get(`${context.origin}/about`);
  fail([
    listed.toSorted().join() !== expected.toSorted().join() && 'the sitemap and the pages differ',
    ...pages.map((file) => canonical(file) !== `${SITE}${addressOf(file)}` && `${addressOf(file)}: canonical address ${canonical(file)}`),
    !(about.status >= 301 && about.status <= 308 && new URL(about.headers.get('location') ?? '', context.origin).pathname === '/about/') && `/about: status ${about.status}, not a redirect to /about/`,
  ]);
}

async function videos({ origin, dist, files }: Context): Promise<void> {
  await checkEach(Object.keys(files).filter((file) => file.endsWith('.mp4')), async (file) => {
    const whole = readFileSync(join(dist, file));
    const part = async (range: string) => {
      const response = await get(`${origin}/${file}`, { headers: { range } });
      return { status: response.status, range: response.headers.get('content-range'), bytes: Buffer.from(await response.arrayBuffer()) };
    };
    const [first, last, beyond] = await Promise.all([part('bytes=0-99'), part('bytes=-100'), part(`bytes=${whole.length}-`)]);
    const isRight =
      first.status === 206 && first.range === `bytes 0-99/${whole.length}` && first.bytes.equals(whole.subarray(0, 100)) &&
      last.status === 206 && last.bytes.equals(whole.subarray(-100)) && beyond.status === 416;
    return isRight ? null : `/${file}: parts answer ${first.status}, ${last.status}, ${beyond.status}, not 206, 206, 416`;
  });
}

async function form({ origin }: Context): Promise<void> {
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const post = (from: string) =>
    get(`${origin}${FORM}`, { method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify({ id: id(), elapsedMs: 60_000 }) });
  const [visit, stranger, empty] = [await get(`${origin}${FORM}`), await post('https://elsewhere.example'), await post(origin)];
  const answers = [visit.status, stranger.status, empty.status].join(', ');
  fail([
    empty.status === 429
      ? `${FORM}: over the limit of five tries a minute. Wait a minute and run this again`
      : answers !== '405, 403, 422' && `${FORM}: answers ${answers}, not 405, 403, 422`,
  ]);
}

const linksIn = (html: string): string[] => [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map(([, address]) => address!.replaceAll('&amp;', '&'));

async function links(context: Context, isOutsideToo: boolean): Promise<void> {
  const known = new Set(Object.keys(context.files).map(addressOf));
  const all = pagesOf(context).flatMap((file) => linksIn(read(context, file)).map((link) => ({ file, link })));
  const outside = [...new Set(all.map(({ link }) => link).filter((link) => /^https?:/.test(link) && !link.startsWith(SITE)))];
  fail([
    ...all
      .filter(({ link }) => /^\/(?!\/)/.test(link) || link.startsWith(`${SITE}/`))
      .filter(({ file, link }) => !(file === '404.html' && link === `${SITE}/404/`))
      .map(({ file, link }) => !known.has(link.replace(SITE, '').split(/[?#]/)[0]!) && `${addressOf(file)}: ${link} is not in the build`),
    ...outside.map((link) => /localhost|127\.0\.0\.1|\.(?:workers|pages)\.dev|\.local\b/.test(link) && `${link} is a private address`),
  ]);
  if (!isOutsideToo) return;
  await checkEach(outside.filter((link) => !REFUSE_SCRIPTS.test(link)), async (link) => {
    const { status } = await get(link, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } });
    return status === 200 ? null : `${link}: status ${status} for a visitor who is not signed in`;
  });
}

async function domain(): Promise<void> {
  const host = new URL(SITE).host;
  const leadsTo = async (from: string, to: string) => {
    const response = await get(from, { redirect: 'follow' }).catch((error: Error) => error);
    if (response instanceof Error) return `${from}: ${response.cause instanceof Error ? response.cause.message : response.message}`;
    return response.url === to && response.status === 200 ? null : `${from} leads to ${response.url} (${response.status}), not ${to}`;
  };
  const crawled = async (agent: string) => {
    const { status } = await get(`${SITE}/`, { headers: { 'user-agent': `Mozilla/5.0 (compatible; ${agent})` } });
    return status === 200 ? null : `${agent} gets status ${status}`;
  };
  fail(
    await Promise.all([
      leadsTo(`http://${host}/about/`, `${SITE}/about/`),
      leadsTo(`https://www.${host}/about/`, `${SITE}/about/`),
      leadsTo(`http://www.${host}/about/`, `${SITE}/about/`),
      ...CRAWLERS.map(crawled),
    ]),
  );
}

async function browser({ origin }: Context): Promise<void> {
  const chrome = await chromium.launch();
  try {
    const visit = async (path: string, form?: string) => {
      const page = await chrome.newPage({ extraHTTPHeaders: passFor(origin) });
      const problems: string[] = [];
      page.on('console', (message) => void (message.type() === 'error' && problems.push(`${path}: ${message.text()}`)));
      page.on('pageerror', (error) => problems.push(`${path}: ${error.message}`));
      page.on('request', (request) => {
        if (/^https?:/.test(request.url()) && !request.url().startsWith(origin)) problems.push(`${path}: loads ${request.url()}`);
        if (request.method() !== 'GET') problems.push(`${path}: sent something to ${request.url()}`);
      });
      await page.goto(`${origin}${path}`, { waitUntil: 'networkidle' });
      if (path === '/about/') {
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 400) {
            scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 60));
          }
        });
        await page.waitForLoadState('networkidle');
        const broken = await page.locator('img:visible').evaluateAll((images) => (images as HTMLImageElement[]).filter((image) => image.complete && !image.naturalWidth).map((image) => image.src));
        problems.push(...broken.map((src) => `${path}: ${src} does not show`));
      }
      if (form) {
        await page.getByRole('button', { name: form }).first().click({ timeout: 10_000 });
        await page.getByRole('dialog').getByLabel('Name').waitFor({ state: 'visible', timeout: 10_000 });
        await page.keyboard.press('Escape');
      }
      await page.close();
      return problems;
    };
    const found = await Promise.all([
      visit('/'), visit('/about/', 'Get in touch'), visit('/consulting/', 'Discuss a project'), visit('/work/landrace-ops/'), visit('/work/chido-guey/'), visit('/demos/landrace/academy/'),
    ]);
    fail(found.flat());
  } finally {
    await chrome.close();
  }
}

export function liveSteps(context: Context, isReal: boolean): Step[] {
  return [
    { name: 'files', run: () => files(context) },
    { name: 'types', run: () => types(context) },
    { name: 'addresses', run: () => addresses(context) },
    { name: 'videos', run: () => videos(context) },
    { name: 'form', run: () => form(context) },
    { name: 'links', run: () => links(context, isReal) },
    { name: 'browser', run: () => browser(context) },
    ...(isReal && !ACCESS_ID ? [{ name: 'domain', run: domain }] : []),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { dist: { type: 'string', default: 'dist' } } });
  const origin = (positionals[0] ?? SITE).replace(/\/$/, '');
  if (!existsSync(values.dist)) throw new Error(`There is no build in ${values.dist} to compare with`);
  const start = performance.now();
  const results = await sideBySide(liveSteps({ origin, dist: values.dist, files: manifestOf(values.dist) }, origin === SITE), '.launch/logs');
  const isOk = results.every((result) => result.isOk);
  console.log(`${origin}: ${isOk ? 'everything is right' : 'NOT right'} (${Math.round((performance.now() - start) / 1000)} s)`);
  process.exitCode = isOk ? 0 : 1;
}
