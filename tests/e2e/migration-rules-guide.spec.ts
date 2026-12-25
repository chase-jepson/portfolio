import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/migration-rules/';

const guide = (page: Page) => page.getByRole('region', { name: 'What to try' });
const press = (page: Page, name: string) => guide(page).getByRole('button', { name }).click();
const mistakes = (page: Page) => page.locator('.mg-count');
const rules = (page: Page) => page.getByRole('dialog', { name: 'Org Rules' });
const row = (page: Page, name: string) => page.locator('.mr-row', { hasText: name });

async function open(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toHaveCount(1);
}

async function saveTwigRule(page: Page) {
  await press(page, 'Show the hidden mistakes');
  await press(page, 'Write the rule');
  await press(page, 'Keep it out for me');
  await expect(rules(page).getByText('5 rows match · 5 rows change')).toBeVisible();
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await expect(mistakes(page)).toContainText('3');
}

test('a rule that would do harm above its blocker is not sent there', async ({ page }) => {
  await open(page);
  await saveTwigRule(page);
  await press(page, 'Write the dipped rule');
  await expect(rules(page).getByLabel('Value').last()).toHaveValue('infused, dipped');
  await expect(guide(page)).toContainText('Save it anyway, then move it up.');
  await rules(page).getByRole('button', { name: 'Remove condition 4' }).click();
  await expect(guide(page)).toContainText('Rule 1 takes these first. Moving this rule up would not fix more rows. Change it, or cancel.');
  await rules(page).getByRole('button', { name: 'Create Rule' }).click();
  await rules(page).getByRole('button', { name: 'Move rule 2 up' }).click();
  await expect(mistakes(page)).toContainText('6');
  await press(page, 'Move it up for me');
  await expect(mistakes(page)).toContainText('3');
});

test('a saved rule that no longer matches: the guide says what saving would undo', async ({ page }) => {
  await open(page);
  await saveTwigRule(page);
  await press(page, 'Write the dipped rule');
  await rules(page).getByRole('button', { name: 'Edit rule 1' }).click();
  const word = rules(page).getByLabel('Value').nth(1);
  await expect(word).toHaveValue('twig');
  await word.fill('zzz');
  await expect(guide(page)).toContainText('Nothing matches now. Saved like this, the rule lets go of five rows.');
  await word.fill('twigs');
  await expect(guide(page)).toContainText('Saved like this, the rule breaks three rows that are right now. Change it, or cancel.');
  await rules(page).getByRole('button', { name: 'Save Rule' }).click();
  await expect(mistakes(page)).toContainText('6');
});

test('a price with a third decimal counts in cents, so the row agrees with its own cell', async ({ page }) => {
  await open(page);
  await press(page, 'Show the hidden mistakes');
  await expect(mistakes(page)).toContainText('7');
  const price = page.getByLabel('Price of Brindlewick Body Balm 500mg');
  await price.fill('24.001');
  await price.blur();
  await expect(price).toHaveValue('24.00');
  await expect(mistakes(page)).toContainText('7');
  await expect(row(page, 'Brindlewick Body Balm 500mg')).not.toContainText('Should be');
});
