import { gzipSync } from 'node:zlib';
import { expect, test, type FrameLocator, type Locator, type Page, type Response } from '@playwright/test';
import { LANDRACE_SEED, generateMarket } from '../../src/demos/landrace/fixture/generate';

export const HOST = '/work/landrace-ops/';
export const PICKER_TITLE = 'You run one of these dispensaries. Pick yours.';
export const READY_MS = 1000;
const MAX_BYTES = 120_000;
const FAST_4G = {
  offline: false, latency: 170, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8,
};

export const market = generateMarket(LANDRACE_SEED);
export const nameOf = (id: string) => market.stores.find((store) => store.id === id)!.name;

export type Scope = Page | FrameLocator;
export const h1 = (scope: Scope) => scope.getByRole('heading', { level: 1 });
export const pickButton = (scope: Scope, id: string) => scope.getByTestId(`pick-${id}`);
export const BAR_PX = 44;
export const announcer = (scope: Scope) => scope.getByTestId('announcer');
export const waitReady = (scope: Scope) => scope.locator('main[data-ready="true"]').waitFor();
export const box = (locator: Locator) => locator.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

export const only = (...projects: string[]) =>
  test.skip(!projects.includes(test.info().project.name), `runs in: ${projects.join(', ')}`);

export const hostFrame = (page: Page) => page.frameLocator('.demo-panel iframe:visible');

export async function openHost(page: Page): Promise<FrameLocator> {
  await page.goto(HOST);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = hostFrame(page);
  await waitReady(frame);
  return frame;
}

export async function openScanInHost(page: Page): Promise<FrameLocator> {
  const frame = await openHost(page);
  await frame.getByRole('link', { name: 'Market Scan' }).click();
  await expect(h1(frame)).toHaveText(PICKER_TITLE);
  await waitReady(frame);
  return frame;
}

export async function holdData(page: Page, id: string): Promise<() => void> {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/data/*-${id}.json`, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  return release;
}

export async function recordAnnouncements(page: Page): Promise<() => Promise<string[]>> {
  await announcer(page).evaluate((el) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => said.push(el.textContent ?? '')).observe(el, {
      childList: true, characterData: true, subtree: true,
    });
  });
  return () => page.evaluate(() => (window as unknown as { said: string[] }).said);
}

export const watchLayoutShift = (page: Page) =>
  page.evaluate(() => {
    const total = { value: 0 };
    Object.assign(window, { shiftTotal: total });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) total.value += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
export const shiftTotal = (page: Page) =>
  page.evaluate(() => (window as unknown as { shiftTotal: { value: number } }).shiftTotal.value);

export async function expectFastOn4G(page: Page, path: string): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  const times: number[] = [];
  let responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  for (let i = 0; i < 3; i += 1) {
    await page.goto('about:blank');
    responses = [];
    await page.goto(path, { waitUntil: 'commit' });
    times.push(
      await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const check = () =>
              document.querySelector('main[data-ready="true"]') ? resolve(performance.now()) : requestAnimationFrame(check);
            check();
          }),
      ),
    );
  }
  const beforeReady = [...responses];
  const bytes = await Promise.all(beforeReady.map(async (r) => gzipSync(await r.body()).length));
  const total = bytes.reduce((sum, n) => sum + n, 0);
  const median = [...times].sort((a, b) => a - b)[1]!;
  const result = `${times.map(Math.round).join(', ')} ms, ${total} bytes gzip`;
  test.info().annotations.push({ type: 'speed', description: result });
  console.log(`${path} on fast 4G: ${result}`);
  expect(median).toBeLessThan(READY_MS);
  expect(total).toBeLessThanOrEqual(MAX_BYTES);
  expect(beforeReady.filter((r) => r.request().resourceType() === 'font')).toEqual([]);
  const { host } = new URL(page.url());
  expect(beforeReady.filter((r) => new URL(r.url()).host !== host)).toEqual([]);
}
