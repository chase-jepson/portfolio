import { expect, test } from '@playwright/test';

const MISSING_URL = '/no/such/deep/page/';
const PAPER = 'rgb(243, 238, 228)';

test('the 404 page works at any depth', async ({ page }) => {
  const failed: string[] = [];
  page.on('requestfailed', (request) => failed.push(request.url()));
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).pathname !== MISSING_URL) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });

  const response = await page.goto(MISSING_URL);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Off the map');
  await expect(page.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
  await expect(page.locator('main').getByRole('link', { name: /my work/i })).toHaveAttribute('href', '/work/');
  await expect(page.locator('main ul a')).toHaveCount(4);
  for (const href of await page.locator('main a').evaluateAll((a) => a.map((el) => el.getAttribute('href')))) {
    expect(href, 'links are absolute').toMatch(/^\//);
  }

  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background, 'styles load at depth').toBe(PAPER);

  const { scrollWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth }));
  expect(scrollWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(failed).toEqual([]);
});

for (const how of [{ reducedMotion: 'reduce' }, { javaScriptEnabled: false }] as const) {
  test(`the 404 page shows its map with ${JSON.stringify(how)}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...how, baseURL, viewport: { width: 320, height: 844 } });
    const page = await context.newPage();
    await page.goto(MISSING_URL);
    const map = page.locator('.off-map');
    await expect(map).toBeInViewport({ ratio: 1 });
    const box = (await map.boundingBox())!;
    for (const part of ['.pin', 'text']) {
      const inner = (await map.locator(part).last().boundingBox())!;
      expect(inner.x, part).toBeGreaterThanOrEqual(box.x);
      expect(inner.x + inner.width, part).toBeLessThanOrEqual(box.x + box.width);
      expect(inner.y + inner.height, part).toBeLessThanOrEqual(box.y + box.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await context.close();
  });
}
