import { gzipSync } from 'node:zlib';
import type { Page, Request, Response } from '@playwright/test';
import { DEMO_PATH, PAULINA, expect, openDemo, openTab, screen, stubSpeech, test, topicSlugs } from './helpers/chido';

const DEMO_WEIGHT_MAX = 60 * 1024;
const INTERACTIVE_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
const RUNS = 3;
const QUIET_MS = 500;

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'weight does not depend on width'));

function watchNetwork(page: Page) {
  const responses: Response[] = [];
  const open = new Set<Request>();
  let lastChange = Date.now();
  const settle = (request: Request) => {
    open.delete(request);
    lastChange = Date.now();
  };
  page.on('request', (request) => {
    open.add(request);
    lastChange = Date.now();
  });
  page.on('response', (response) => responses.push(response));
  page.on('requestfinished', settle);
  page.on('requestfailed', settle);
  const whenQuiet = () => expect.poll(() => open.size === 0 && Date.now() - lastChange > QUIET_MS).toBe(true);
  return { responses, whenQuiet };
}

test('initial load fits the byte budget', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  const { responses, whenQuiet } = watchNetwork(page);
  await page.goto(DEMO_PATH);
  await page.locator('button[data-topic="survival-basics"]').click();
  await expect(page.locator('[data-exercise="flashcard"]')).toBeVisible();
  await whenQuiet();

  const parts = await Promise.all(
    responses
      .filter((response) => response.ok())
      .map(async (response) => ({ path: new URL(response.url()).pathname, bytes: gzipSync(await response.body()).length })),
  );
  const total = parts.reduce((sum, { bytes }) => sum + bytes, 0);
  const list = parts.map(({ path, bytes }) => `${bytes} ${path}`).join('\n');
  expect(list).toContain('/_astro/fsrs-');
  expect(total, `gzip bytes in ${parts.length} files:\n${list}`).toBeLessThanOrEqual(DEMO_WEIGHT_MAX);
});

const LAZY_TABS = ['Scenarios', 'Games', 'Review', 'Profile'] as const;
const fileOf = (response: Response) => new URL(response.url()).pathname.split('/').at(-1)!;

for (const name of LAZY_TABS) {
  test(`the ${name} tab loads when it opens, not with the page`, async ({ page }, testInfo) => {
    await stubSpeech(page, PAULINA);
    const { responses, whenQuiet } = watchNetwork(page);
    await openDemo(page);
    await whenQuiet();
    const isTabFile = (file: string) => file.startsWith(`${name}Tab.`);
    expect(responses.map(fileOf).filter(isTabFile), 'with the page').toEqual([]);

    const before = responses.length;
    await openTab(page, name);
    await expect(screen(page).locator('.tab-wait')).toHaveCount(0);
    await whenQuiet();
    const brought = responses.slice(before).filter((response) => response.ok());
    expect(brought.map(fileOf).filter(isTabFile)).toHaveLength(1);
    const sizes = await Promise.all(brought.map(async (response) => gzipSync(await response.body()).length));
    const total = sizes.reduce((sum, bytes) => sum + bytes, 0);
    testInfo.annotations.push({ type: 'gzip bytes', description: `${name}: ${total} in ${brought.length} files` });
  });
}

test('no topic loads with the page: one loads when a visitor points at it, or tabs to it', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  const loaded: string[] = [];
  page.on('requestfinished', (request) => {
    const file = new URL(request.url()).pathname.split('/').at(-1)!;
    loaded.push(...topicSlugs.filter((slug) => file.startsWith(`${slug}.`)));
  });
  await openDemo(page);
  await page.waitForLoadState('networkidle');
  expect(loaded, 'with the page').toEqual([]);
  await page.locator('button[data-topic="cdmx-slang"]').hover();
  await expect.poll(() => loaded).toEqual(['cdmx-slang']);
  await page.locator('button[data-topic="food-and-drink"]').focus();
  await expect.poll(() => loaded).toEqual(['cdmx-slang', 'food-and-drink']);
});

test('interactive under 1 s on Fast 4G', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await page.addInitScript(() => {
    new MutationObserver((changes) => {
      const isReady = changes.some(({ target }) => (target as HTMLElement).dataset.ready === 'true');
      if (isReady) Object.assign(window, { __readyAt: performance.now() });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
  });
  const readyAt = () => page.evaluate(() => (window as unknown as { __readyAt?: number }).__readyAt);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);

  const times: number[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    await page.goto('about:blank');
    await page.goto(DEMO_PATH, { waitUntil: 'commit' });
    await expect.poll(readyAt).toBeGreaterThan(0);
    times.push(Math.round((await readyAt())!));
  }
  const median = [...times].sort((a, b) => a - b)[Math.floor(RUNS / 2)];
  expect(median, `ready after ${times.join(', ')} ms`).toBeLessThan(INTERACTIVE_MAX_MS);
});
