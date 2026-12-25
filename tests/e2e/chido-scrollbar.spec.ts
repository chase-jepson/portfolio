import { expect, firstItems, openDemo, openTab, saveProfile, test } from './helpers/chido';
import { saveDueWords } from './helpers/chido-review';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const PANEL = { width: 1038, height: 720 };
const LONG_QUEUE = 24;

const barWidth = (element: Element) => (element as HTMLElement).offsetWidth - element.clientWidth;

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'phones draw scrollbars over the page');
  await page.setViewportSize(PANEL);
  await saveDueWords(page, firstItems(LONG_QUEUE));
});

for (const device of ['iphone', 'ipad', 'mac'] as const) {
  test(`only the open tab scrolls, and its scrollbar moves nothing: ${device}`, async ({ page }) => {
    await saveProfile(page, { device });
    await openDemo(page);
    const shortTab = (await page.locator('#panel-lessons h1').boundingBox())!;
    await openTab(page, 'Review');
    const panel = page.locator('#panel-review');
    await expect(panel.locator('[data-queue] li')).toHaveCount(LONG_QUEUE);
    expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    expect((await panel.locator('h1').boundingBox())!.x).toBe(shortTab.x);
    expect(await page.locator('html').evaluate(barWidth), 'the page itself never scrolls').toBe(0);
    const queueBar = await panel.evaluate(barWidth);
    if (device !== 'mac') {
      expect(queueBar).toBe(0);
      return;
    }
    expect(queueBar).toBeGreaterThan(0);
    await openTab(page, 'Lessons');
    const lessons = page.locator('#panel-lessons');
    expect(await lessons.evaluate((el) => el.scrollHeight - el.clientHeight), 'Lessons does not scroll').toBe(0);
    expect(await lessons.evaluate(barWidth)).toBe(queueBar);
  });
}
