import { gzipSync } from 'node:zlib';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, PHONE_DEMO } from './corc-demo';

const READY_LIMIT_MS = 1_000;
const BYTES_LIMIT = 60_000;
const RUNS = 3;
const CLOCK_SLACK_SEC = 0.005;
const FAST_4G = {
  offline: false,
  latency: 170,
  downloadThroughput: 9_000_000 / 8,
  uploadThroughput: 1_500_000 / 8,
};
const AVATAR_PREFIX = '/demos/corc/avatar/';
const STILL = '/demos/corc/corc-still.webp';
const LATE_FILES = (path: string) => path.startsWith(AVATAR_PREFIX) || path === STILL;

type Seen = {
  id: string;
  url: string;
  type: string;
  startedAt: number;
  finishedAt?: number;
};

type Measure = {
  readyMs: number;
  seen: Seen[];
  gzipBefore: Map<string, number>;
  originSec: number;
  host: string;
};

async function recordReady(page: Page) {
  await page.addInitScript(() => {
    const isReady = () => document.querySelector('[data-ready="true"]') !== null;
    const note = () => {
      if (!isReady()) return false;
      Object.assign(window, { readyAt: performance.now() });
      return true;
    };
    const watch = () => {
      if (note()) return;
      new MutationObserver((_list, observer) => {
        if (note()) observer.disconnect();
      }).observe(document, { attributes: true, childList: true, subtree: true });
    };
    watch();
  });
}

async function measure(page: Page, path: string): Promise<Measure> {
  await recordReady(page);
  const cdp = await page.context().newCDPSession(page);
  const seen = new Map<string, Seen>();
  let offset = 0;
  cdp.on('Network.requestWillBeSent', (event) => {
    offset = event.wallTime - event.timestamp;
    seen.set(event.requestId, {
      id: event.requestId,
      url: event.request.url,
      type: event.type ?? '',
      startedAt: event.wallTime,
    });
  });
  cdp.on('Network.loadingFinished', (event) => {
    const entry = seen.get(event.requestId);
    if (entry) seen.set(event.requestId, { ...entry, finishedAt: event.timestamp + offset });
  });
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  await page.goto(path);
  await page.waitForSelector('[data-ready="true"]', { state: 'attached' });
  const { readyMs, originMs } = await page.evaluate(() => ({
    readyMs: (window as unknown as { readyAt: number }).readyAt,
    originMs: performance.timeOrigin,
  }));
  await waitForLateFiles(page, path, () => [...seen.values()]);
  const originSec = originMs / 1000;
  const readyAt = originSec + readyMs / 1000;
  const all = [...seen.values()];
  const gzipBefore = new Map<string, number>();
  for (const entry of all) {
    const isBefore = entry.finishedAt !== undefined && entry.finishedAt <= readyAt;
    if (!isBefore || entry.url.startsWith('data:')) continue;
    const body = await cdp.send('Network.getResponseBody', { requestId: entry.id });
    const bytes = Buffer.from(body.body, body.base64Encoded ? 'base64' : 'utf8');
    const { pathname } = new URL(entry.url);
    gzipBefore.set(pathname, (gzipBefore.get(pathname) ?? 0) + gzipSync(bytes, { level: 9 }).length);
  }
  return { readyMs, seen: all, gzipBefore, originSec, host: new URL(page.url()).host };
}

async function waitForLateFiles(page: Page, path: string, seen: () => Seen[]) {
  if (path === DEMO) {
    const slot = page.getByTestId('corc-avatar-slot');
    await expect(slot, 'the avatar can play').toHaveAttribute('data-live', 'true', { timeout: 15_000 });
    return;
  }
  const hasStill = () =>
    seen().some(({ url, finishedAt }) => new URL(url).pathname === STILL && finishedAt !== undefined);
  await expect.poll(hasStill, { message: 'the still image has loaded', timeout: 15_000 }).toBe(true);
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function measureRuns(browser: Browser, path: string) {
  const runs: Measure[] = [];
  for (let i = 0; i < RUNS; i += 1) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    runs.push(await measure(await context.newPage(), path));
    await context.close();
  }
  return runs;
}

const pages = [
  ['desktop page', DEMO],
  ['phone page', PHONE_DEMO],
] as const;

for (const [label, path] of pages) {
  test.describe(label, () => {
    let runs: Measure[] = [];
    test.beforeAll(async ({ browser }, info) => {
      test.skip(info.project.name !== 'desktop', 'speed is measured on the desktop project only');
      test.setTimeout(120_000);
      runs = await measureRuns(browser, path);
    });

    test(`is ready in under ${READY_LIMIT_MS} ms on fast 4G`, () => {
      const times = runs.map((run) => Math.round(run.readyMs));
      expect(
        median(times),
        `ready times in ms, measured in the page: ${times.join(', ')}; limit ${READY_LIMIT_MS}`,
      ).toBeLessThan(READY_LIMIT_MS);
    });

    test(`loads at most ${BYTES_LIMIT} bytes (gzip) before it is ready`, () => {
      const sums = runs.map((run) => [...run.gzipBefore.values()].reduce((a, b) => a + b, 0));
      const detail = [...runs[0]!.gzipBefore].map(([name, size]) => `${name}=${size}`).join(' ');
      expect(
        Math.max(...sums),
        `gzip bytes before ready, per run: ${sums.join(', ')}; limit ${BYTES_LIMIT}; first run: ${detail}`,
      ).toBeLessThanOrEqual(BYTES_LIMIT);
      for (const run of runs) {
        const late = [...run.gzipBefore.keys()].filter((name) => LATE_FILES(name));
        expect(late, 'the avatar and the still must not finish before ready').toEqual([]);
      }
    });

    test('asks for the avatar and the still only after ready', () => {
      for (const run of runs) {
        const readyAt = run.originSec + run.readyMs / 1000;
        const late = run.seen.filter((entry) => LATE_FILES(new URL(entry.url).pathname));
        for (const entry of late) {
          expect(
            entry.startedAt,
            `${entry.url} started ${Math.round((readyAt - entry.startedAt) * 1000)} ms before ready`,
          ).toBeGreaterThanOrEqual(readyAt - CLOCK_SLACK_SEC);
        }
        const names = late.map((entry) => new URL(entry.url).pathname).sort();
        const wanted = path === DEMO ? [`${AVATAR_PREFIX}stage/`, STILL] : [STILL];
        expect(names, 'the late files of this page').toEqual(wanted);
      }
    });

    test('makes no third-party request and loads no font', () => {
      for (const run of runs) {
        const outside = run.seen
          .map((entry) => entry.url)
          .filter((url) => !url.startsWith('data:') && !url.startsWith('blob:'))
          .filter((url) => new URL(url).host !== run.host);
        expect(outside).toEqual([]);
        expect(run.seen.filter((entry) => entry.type === 'Font').map((entry) => entry.url)).toEqual([]);
      }
    });
  });
}
