import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/catalog-health-score/';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const note = (page: Page) => page.locator('.chs-note');

test('after a rename the guide and its button use the name that the list shows', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  await expect(note(page)).toContainText('Sunday Static scores 0.');

  await button(page, 'Open Sunday Static').click();
  const drawer = page.getByRole('dialog', { name: 'Sunday Static' });
  await drawer.getByLabel('Product Name').fill('Fixture');
  const renamed = page.getByRole('dialog', { name: 'Fixture' });
  await renamed.getByRole('button', { name: 'Save', exact: true }).click();
  await renamed.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await expect(button(page, 'Fixture')).toBeVisible();
  await expect(note(page)).toHaveText('Each ring scores one listing, from 0 to 100. Which one would you fix first? Fixture scores 0.');
  await expect(page.getByText('Sunday Static')).toHaveCount(0);
  const again = button(page, 'Open Fixture');
  await expect(again).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await again.click();
  await expect(page.getByRole('dialog', { name: 'Fixture' })).toBeVisible();
  expect(errors).toEqual([]);
});

const LONG_NAMES = {
  'many words': 'A Very Long Product Name That A Visitor Might Type To See What Breaks Here',
  'one word': 'W'.repeat(60),
};
for (const [kind, LONG] of Object.entries(LONG_NAMES)) {
  test(`a very long name stays inside the frame, and leaves the guide its room (${kind})`, async ({ page }) => {
    await page.goto(DEMO);
    await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
    await button(page, 'Open Sunday Static').click();
    await page.getByRole('dialog', { name: 'Sunday Static' }).getByLabel('Product Name').fill(LONG);
    const drawer = page.getByRole('dialog', { name: LONG });
    await drawer.getByRole('button', { name: 'Save', exact: true }).click();
    await drawer.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const again = button(page, `Open ${LONG}`);
    await expect(again).toBeVisible();
    const frame = page.viewportSize()!.width;
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(frame);
    const [box, line] = [await again.boundingBox(), await note(page).boundingBox()];
    expect(box!.x + box!.width).toBeLessThanOrEqual(frame);
    expect(box!.width).toBeLessThanOrEqual(frame > 760 ? 320 : frame - 20);
    expect(line!.width).toBeGreaterThanOrEqual(frame * 0.6);
    await again.click();
    await expect(page.getByRole('dialog', { name: LONG })).toBeVisible();
  });
}
