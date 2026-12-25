import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { listFiles } from './dist-files';
import { LINKEDIN } from './helpers/inquiry-form';

test.skip(SHOW_CONSULTING, 'this build has the consulting section');

test('the build has no consulting page, link, entry, or structured data', () => {
  expect(existsSync('dist/consulting')).toBe(false);
  const files = listFiles('dist').filter((file) => /\.(?:html|xml|txt)$/.test(file) || file.endsWith('_headers'));
  expect(files).toEqual(expect.arrayContaining(['dist/sitemap.xml', 'dist/llms.txt', 'dist/about/index.html']));
  const hits = files.filter((file) => /consulting|data-inquiry|Discuss a project|"@type":"Service"/i.test(readFileSync(file, 'utf8')));
  expect(hits).toEqual([]);
});

test('a consulting address answers with the 404 page', async ({ page }) => {
  for (const path of ['/consulting/', '/consulting/data-migration/']) {
    expect((await page.goto(path))!.status(), path).toBe(404);
  }
});

test('the menu fits, and "Get in touch" on About opens LinkedIn', async ({ page, context }) => {
  await context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
  await page.goto('/about/');
  await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Consulting' })).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'Get in touch' }).click();
  await expect(page).toHaveURL(LINKEDIN);
});
