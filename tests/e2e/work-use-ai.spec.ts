import { expect, test, type Page } from '@playwright/test';
import { AT_LOAD, demoWeight } from './helpers/demo-weight';
import { useAiDriver } from './helpers/use-ai-driver';
import {
  CLAUDE_DARK_CARD, HARBOR_LIGHT_CARD, expectServedVendorMatchesPin, watchPage, type Problems,
} from './helpers/use-ai-shared';

const PAGE = '/work/use-ai/';
const FRAME = 'iframe[title="Use AI widget demo (invented data)"]';
const FRAME_HEIGHT = 600;
const HEIGHT_TOLERANCE_PX = 1;
const WEIGHT_BUDGET = 60 * 1024;

let problems: Problems;

async function openDemo(page: Page) {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const demo = useAiDriver(page.frameLocator(FRAME));
  await expect(demo.cards()).toHaveCount(3);
  return demo;
}

test.beforeEach(async ({ page }) => {
  problems = watchPage(page);
});

test('iframe points at the demo page', async ({ page }) => {
  await openDemo(page);
  const frame = page.locator(FRAME);
  await expect(frame).toHaveAttribute('src', '/demos/use-ai/');
  await expect(page.locator('.demo-panel iframe')).toHaveCount(1);
  const box = (await frame.boundingBox())!;
  expect(Math.abs(box.height - FRAME_HEIGHT)).toBeLessThanOrEqual(HEIGHT_TOLERANCE_PX);
});

test('three cards render inside the frame', async ({ page }) => {
  const demo = await openDemo(page);
  await expect(demo.cards()).toHaveCount(3);
  await expect(page.frameLocator(FRAME).locator('.plan-chip')).toHaveText(['Max (5x)', 'Pro', 'Plus']);
});

test('switching theme inside the frame changes card colors', async ({ page }) => {
  const demo = await openDemo(page);
  await expect.poll(() => demo.cardBackground()).toBe(CLAUDE_DARK_CARD);
  await demo.setTheme('harbor-light');
  await expect.poll(() => demo.cardBackground()).toBe(HARBOR_LIGHT_CARD);
});

test('Simulate 90% shows the alert inside the frame', async ({ page }) => {
  const demo = await openDemo(page);
  await demo.simulate90();
  await expect(demo.alert()).toContainText('90%');
});

test('caption and text summary are on the page', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('.demo-caption')).toContainText('invented');
  await expect(page.locator('.demo-summary')).toContainText('Codex Side projects');
});

test('Settings Save and Cancel are reachable inside the 600px frame', async ({ page }) => {
  const demo = await openDemo(page);
  await demo.openSettings();
  const frame = page.frameLocator(FRAME);
  for (const button of [frame.locator('#settings-save'), frame.locator('#settings-cancel')]) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click({ trial: true });
  }
  await demo.cancel();
  await expect(demo.settingsPanel()).toBeHidden();
});

test('no console errors, page errors, failed requests, or external hosts', async ({ page }) => {
  const demo = await openDemo(page);
  await demo.refresh();
  await demo.simulate90();
  await expect(demo.alert()).toContainText('90%');
  await demo.openSettings();
  await demo.cancel();

  const { origin } = new URL(page.url());
  expect(problems.errors).toEqual([]);
  expect(problems.failed).toEqual([]);
  expect(problems.urls.filter((url) => !url.startsWith(`${origin}/`) && !url.startsWith('data:'))).toEqual([]);
});

test('no horizontal overflow, on the page or inside the frame', async ({ page }) => {
  await openDemo(page);
  const { width } = page.viewportSize()!;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const inner = await page.frameLocator(FRAME).locator('html').evaluate((html) => ({
    scroll: html.scrollWidth,
    client: html.clientWidth,
  }));
  expect(inner.scroll).toBeLessThanOrEqual(inner.client);
});

test('served vendored files match PINNED.json', async ({ request }) => {
  await expectServedVendorMatchesPin(request, '/demos/use-ai/');
});

test('demo weight stays under 60 KB compressed', async () => {
  const { gzipBytes, files } = await demoWeight('dist', 'demos/use-ai/index.html', { ready: AT_LOAD });
  expect(files.some((file) => file.endsWith('/vendor/main.js'))).toBe(true);
  expect(files.some((file) => file.endsWith('/vendor/style.css'))).toBe(true);
  expect(files.some((file) => file.startsWith('/_astro/') && file.endsWith('.js'))).toBe(true);
  expect(files.some((file) => file.startsWith('/_astro/') && file.endsWith('.css'))).toBe(true);
  expect(gzipBytes, files.join(', ')).toBeLessThan(WEIGHT_BUDGET);
});
