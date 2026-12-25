import { expect, test } from '@playwright/test';

test('home responds with the site name', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chase Jepson');
});
