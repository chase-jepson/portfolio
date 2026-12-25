import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/prompt-to-product/';
const rows = (page: Page) => page.locator('.f-log .f-table tbody tr');
const chips = (page: Page) => page.getByRole('button', { name: /^Remove filter: / });
const filter = (page: Page, name: string) => page.locator('.f-log .f-filters').getByRole('button', { name, exact: true });

test('"Clear Filters" in the first history log clears every filter, not only the status', async ({ page }) => {
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  await page.getByRole('group', { name: 'Feature' }).getByRole('button', { name: 'History log' }).click();
  await page.getByRole('dialog', { name: 'Catalog History Log' }).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(chips(page)).toHaveText(['Deactivated']);

  await filter(page, 'Category').click();
  await page.getByRole('option', { name: 'Beverage', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(chips(page)).toHaveText(['Deactivated', 'Beverage']);
  await filter(page, '1 Category').click();
  await page.getByRole('option', { name: 'Edible', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(chips(page)).toHaveCount(3);

  await page.getByRole('button', { name: 'Clear Filters' }).click();
  await expect(chips(page)).toHaveCount(0);
  await expect(filter(page, 'Category')).toBeVisible();
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Page 12' })).toBeVisible();
});
