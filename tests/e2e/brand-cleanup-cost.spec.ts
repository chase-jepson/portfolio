import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/brand-cleanup/';
const FRAMES = { phone: { width: 348, height: 675 }, laptop: { width: 942, height: 614 }, desktop: { width: 1038, height: 720 } };
type Device = keyof typeof FRAMES;

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

async function open(page: Page) {
  await page.setViewportSize(FRAMES[test.info().project.name as Device]);
  await page.goto(DEMO);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
}

async function reassign(page: Page, from: string, find: string, to: string, said: string) {
  await page.getByRole('searchbox', { name: 'Search brands' }).fill(from);
  await button(page, `More actions for ${from}`).click();
  await page.getByRole('menuitem', { name: 'Reassign' }).click();
  await page.getByRole('combobox', { name: 'Reassign to' }).fill(find);
  await page.getByRole('option', { name: to }).click();
  await button(page, 'Confirm').click();
  await expect(page.getByRole('status').filter({ hasText: said })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('searchbox', { name: 'Search brands' }).fill('');
}

async function mergeAnyway(page: Page) {
  await button(page, 'Group lookalikes').click();
  for (let step = 0; step < 3; step += 1) await page.getByRole('slider').press('ArrowRight');
  await button(page, 'Merge anyway').click();
  return page.getByRole('region', { name: 'Group lookalikes' });
}

test('merging anyway counts a product once, after its record went to the other company by hand', async ({ page }) => {
  await open(page);
  await reassign(page, 'QUILLBROOK', 'quill &', 'Quill & Brook (18 products)', 'QUILLBROOK is gone, and its 22 products say Quill & Brook.');
  const panel = await mergeAnyway(page);
  const seen = panel.getByRole('list', { name: 'What a shopper sees' });
  await expect(seen.getByRole('listitem')).toHaveCount(2);
  await expect(seen).toContainText('Made by Quill & Brook. 18 of its products now say Quillbrook.');
  await expect(seen).toContainText('Made by Tidewink. 15 of its products now say Tidewick.');
  await expect(panel.getByRole('status')).toHaveText('33 products now carry the wrong name, and Reassign has no undo.');
});

test('merging anyway also counts the products that an earlier wrong merge left under another name', async ({ page }) => {
  await open(page);
  await reassign(page, 'Tidewink', 'tidewick', 'Tidewick (40 products)', 'Tidewink is gone, and its 15 products say Tidewick.');
  const panel = await mergeAnyway(page);
  const seen = panel.getByRole('list', { name: 'What a shopper sees' });
  await expect(seen.getByRole('listitem')).toHaveCount(2);
  await expect(seen).toContainText('Made by Quill & Brook. 18 of its products now say Quillbrook.');
  await expect(seen).toContainText('Made by Tidewink. 15 of its products now say Tidewick.');
  await expect(panel.getByRole('status')).toHaveText('33 products now carry the wrong name, and Reassign has no undo.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
