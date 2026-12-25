import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ALL_PAGES } from './helpers/pages';
import { listFiles } from './dist-files';

const RESUME = '/chase-jepson-resume.pdf';
const NEW_TAB = '(opens in a new tab)';
const MIN_TAP_PX = 44;

const PLACES = [
  { name: 'header', path: '/', where: 'header', label: 'Résumé' },
  { name: 'About page', path: '/about/', where: '#say-hi', label: 'My résumé' },
  { name: 'footer', path: '/skills/', where: 'footer', label: 'My résumé' },
];

for (const { name, path, where, label } of PLACES) {
  test(`the button in the ${name} opens the résumé in a new tab, and the page stays`, async ({ page, context }) => {
    await context.route(`**${RESUME}`, (route) => route.fulfill({ contentType: 'text/html', body: 'Résumé stand-in' }));
    await page.goto(path);
    const link = page.locator(where).getByRole('link', { name: `${label} ${NEW_TAB}`, exact: true });
    await expect(link).toHaveAttribute('rel', 'noopener');
    const newTab = context.waitForEvent('page');
    await link.click();
    await expect(await newTab).toHaveURL(RESUME);
    await expect(page).toHaveURL(path);
    await expect(page.locator('dialog')).toHaveCount(0);
  });
}

test('without JavaScript every résumé button still leads to the PDF', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  for (const [path, count] of [['/', 1], ['/skills/', 2], ['/about/', 3]] as const) {
    await page.goto(path);
    const links = await page.getByRole('link', { name: /résumé/i }).all();
    expect(links, path).toHaveLength(count);
    for (const link of links) {
      await expect(link).toHaveAttribute('href', RESUME);
      await expect(link).toHaveAttribute('target', '_blank');
    }
  }
  await context.close();
});

test('every page has the button in its header, and it says "Résumé"', async ({ page }) => {
  for (const path of ALL_PAGES) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const link = page.locator('header .resume');
    await expect(link, path).toHaveAttribute('href', RESUME);
    await expect(link, path).toHaveText(`Résumé ${NEW_TAB}`);
  }
});

test('on a phone every résumé button is at least 44px tall', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto('/about/');
  for (const link of await page.locator('.resume').all()) {
    const { width, height } = (await link.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(MIN_TAP_PX);
  }
});

test('the PDF arrives whole, as a PDF, to show and not to download', async ({ request }) => {
  const response = await request.get(RESUME);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('application/pdf');
  expect(response.headers()['content-disposition']).toBeUndefined();
  expect((await response.body()).equals(readFileSync('public/chase-jepson-resume.pdf'))).toBe(true);
});

test('the sitemap leaves the PDF out', () => {
  expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('.pdf');
});

test('only a page with an inquiry button loads the script of the inquiry form', () => {
  const pages = listFiles('dist').filter((file) => file.endsWith('.html'));
  const having = (part: RegExp) => pages.filter((file) => part.test(readFileSync(file, 'utf8')));
  expect(pages.length).toBeGreaterThan(40);
  expect(having(/\/_astro\/dialog-/)).toEqual(having(/<a [^>]*\sdata-inquiry[\s=>]/));
});

test('nothing in the build leads to the old request form', () => {
  const files = listFiles('dist').filter((file) => /\.(?:html|js|css|txt|xml)$/.test(file));
  expect(files.filter((file) => /resume-request|Request my résumé/.test(readFileSync(file, 'utf8')))).toEqual([]);
});
