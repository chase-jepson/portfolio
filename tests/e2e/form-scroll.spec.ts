import { expect, test } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { inquiryButton, inquiryDialog } from './helpers/inquiry-form';

test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test('the page behind the form stays exactly where it is', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones draw scrollbars over the page');
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto('/about/');
  const barWidth = () => page.evaluate(() => window.innerWidth - document.documentElement.clientWidth);
  expect(await barWidth()).toBeGreaterThan(0);
  const button = inquiryButton(page, 'Get in touch');
  await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(0);
  const places = () =>
    page.evaluate(() => [...document.querySelectorAll('header a, h1, main .btn, footer a')].map((element) => {
      const { x, y, width } = element.getBoundingClientRect();
      return [x, y, width].map(Math.round).join(' ');
    }));
  const before = await places();
  await button.click();
  const dialog = inquiryDialog(page);
  await expect(dialog).toBeVisible();
  expect(await places()).toEqual(before);

  await page.mouse.move(512, 250);
  for (let i = 0; i < 4; i += 1) await page.mouse.wheel(0, 600);
  await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.mouse.wheel(0, 600);
  expect(await places()).toEqual(before);

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(await places()).toEqual(before);
  await page.mouse.wheel(0, -60);
  await expect.poll(() => page.evaluate(() => window.scrollY), 'the page scrolls again').toBeLessThan(scrolled);
});
