import { expect, test, type Page } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { openInquiry } from './helpers/inquiry-form';
import { WORK } from './helpers/pages';

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'sets its own widths'));

const linesOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate((title) => {
    const range = document.createRange();
    const words = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const lines = new Map<number, string>();
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      for (const { index, 0: word } of node.textContent!.matchAll(/\S+/g)) {
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        const top = Math.round(range.getBoundingClientRect().top);
        lines.set(top, [lines.get(top), word].filter(Boolean).join(' '));
      }
    }
    return [...lines.values()];
  });

test('About keeps its title on two even lines beside the hours', async ({ page }) => {
  await page.goto('/about/');
  for (const width of [960, 1024, 1100, 1179, 1180, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await linesOf(page, 'h1'), `${width}px`).toEqual(['A good day in', 'Mexico City']);
  }
});

test('a long project title on a phone breaks into even lines', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/catalog-health-score/');
  expect(await linesOf(page, 'h1')).toEqual(['Catalog', 'Health Score']);
});

test('no project page cuts the name over its highlights on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { slug } of WORK) {
    await page.goto(`/work/${slug}/`);
    const isCut = await page.locator('.highlights-label').evaluate((label) => label.scrollWidth > label.clientWidth);
    expect(isCut, slug).toBe(false);
  }
});

test('the far side of a card on About is see-through before and after the turn', async ({ page }) => {
  await page.goto('/about/');
  const card = page.locator('[data-cards] .card').first();
  await expect(card.locator('.front')).toHaveCSS('opacity', '1');
  await expect(card.locator('.back')).toHaveCSS('opacity', '0');
  await card.click();
  await expect(card.locator('.back')).toHaveCSS('opacity', '1');
  await expect(card.locator('.front')).toHaveCSS('opacity', '0');
});

test('the Service field gives up the browser’s look and draws its own arrow', async ({ page }) => {
  test.skip(!SHOW_CONSULTING, 'this build has no consulting section');
  const service = (await openInquiry(page)).getByLabel('Service');
  await expect(service).toHaveCSS('appearance', 'none');
  await expect(service).toHaveCSS('background-image', /^url\("data:image\/svg/);
});
