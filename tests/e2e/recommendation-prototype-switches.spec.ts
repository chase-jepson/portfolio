import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/recommendation-prototype/';
const card = (page: Page, lane: string) => page.locator(`.r-card[data-lane="${lane}"]`);
const rule = (page: Page, name: string) => page.getByRole('switch', { name });

async function openDemo(page: Page, shopper?: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
  if (shopper) {
    await page.getByRole('button', { name: shopper, exact: true }).click();
    await expect(page.locator('.r-card.r-skeleton')).toHaveCount(0);
  }
  return errors;
}

test('Sam without the guardrails: the Edible line shows off, held, and the count agrees', async ({ page }) => {
  const errors = await openDemo(page, 'Sam');
  await expect(page.locator('[data-part="off-count"]')).toHaveText('5 of 5 on');
  await expect(rule(page, 'Edible line')).toBeChecked();

  await rule(page, 'Guardrails').click();
  await expect(card(page, 'on-sale')).toContainText('Big Batch Gummies');
  await expect(rule(page, 'Edible line')).not.toBeChecked();
  await expect(rule(page, 'Edible line')).toBeDisabled();
  await expect(rule(page, 'Edible line')).toHaveAccessibleDescription('Part of the guardrails');
  await expect(page.locator('[data-part="off-count"]')).toHaveText('3 of 5 on');
  const look = (name: string) =>
    rule(page, name).evaluate((input) => {
      const { borderTopStyle, color } = getComputedStyle(input.closest('label')!);
      return { borderTopStyle, color };
    });
  expect((await look('Edible line')).borderTopStyle).toBe('dashed');
  expect((await look('Edible line')).color).not.toBe((await look('Guardrails')).color);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await rule(page, 'Guardrails').click();
  await expect(rule(page, 'Edible line')).toBeChecked();
  await expect(rule(page, 'Edible line')).toBeEnabled();
  await expect(page.locator('[data-part="off-count"]')).toHaveText('5 of 5 on');
  await expect(card(page, 'on-sale')).not.toContainText('Big Batch Gummies');
  expect(errors).toEqual([]);
});

test('Morgan: "Ask the menu why not" opens the Menu and then goes away', async ({ page }) => {
  await openDemo(page, 'Morgan');
  const ask = page.locator('.g-say .g-next', { hasText: 'Ask the menu why not' });
  await ask.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', { name: 'Menu' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-menu')).toBeVisible();
  await expect(page.locator('.g-say .g-next')).toHaveCount(0);
  await expect(page.locator('.g-text')).toContainText('Morgan’s first visit');
  await expect(page.getByRole('tab', { name: 'Menu' })).toBeFocused();

  await page.getByRole('tab', { name: /Suggestions/ }).click();
  await expect(ask).toBeVisible();
});

test('on the Menu tab, the guide’s switch button shows the board that its line is about', async ({ page }) => {
  await openDemo(page, 'Jordan');
  await page.getByRole('tab', { name: 'Menu' }).click();
  await expect(page.locator('#panel-menu')).toBeVisible();
  const off = page.locator('.g-say .g-next', { hasText: 'Turn the guardrails off' });
  await off.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.g-text')).toContainText('Jordan gets a vape cartridge');
  await expect(page.getByRole('tab', { name: /Suggestions/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-board')).toBeVisible();
  await expect(card(page, 'on-sale')).toContainText('Citrus 510 Cartridge');
  await expect(card(page, 'on-sale').locator('.r-why')).toBeInViewport();
  await expect(page.locator('.g-say .g-next', { hasText: 'Turn it back on' })).toBeFocused();

  await page.getByRole('tab', { name: 'Menu' }).click();
  await rule(page, 'Battery check').click();
  await expect(page.locator('#panel-menu')).toBeVisible();
});

test('a phone: Escape brings the row that opened the sheet back on screen', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'the sheet over a page that scrolls is the phone layout');
  await page.setViewportSize({ width: 348, height: 675 });
  await openDemo(page);
  await page.getByRole('tab', { name: 'Menu' }).click();
  const row = page.locator('[data-do="open-product"]').first();
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row).toBeFocused();
  await expect(row).toBeInViewport({ ratio: 1 });
});
