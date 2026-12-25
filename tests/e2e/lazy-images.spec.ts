import { expect, test, type Page } from '@playwright/test';
import { ALL_PAGES } from './helpers/pages';

const lazyOnFirstScreen = (page: Page) =>
  page.locator('img[loading="lazy"]').evaluateAll((images) =>
    (images as HTMLImageElement[])
      .filter((image) => image.getClientRects().length > 0 && image.getBoundingClientRect().top < window.innerHeight)
      .map((image) => image.getAttribute('src')),
  );

for (const path of ALL_PAGES) {
  test(`no image on the first screen is lazy, so the size gate counts it: ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await lazyOnFirstScreen(page)).toEqual([]);
  });
}

test('the check above can tell the first screen from the rest', async ({ page }) => {
  await page.goto('/about/');
  await page.evaluate(() => {
    const image = (src: string) => Object.assign(new Image(10, 10), { loading: 'lazy', src });
    document.querySelector('main')!.prepend(image('/planted-top.webp'));
    document.querySelector('footer')!.append(image('/planted-bottom.webp'));
  });
  expect(await lazyOnFirstScreen(page)).toEqual(['/planted-top.webp']);
});
