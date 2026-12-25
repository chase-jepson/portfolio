import { expect, test } from '@playwright/test';
import { formOf, openDemo as openLaunch, tool } from './helpers/launch';
import { nextOf, openDemo as openWeedy, panelOf } from './helpers/weedy';

test('launch automation: a Treez URL of only spaces stops Next, and no request goes out', async ({ page }) => {
  await openLaunch(page);
  const form = formOf(page);
  await form.getByLabel('Instance Request').selectOption('Request instance');
  await form.getByLabel('Timezone').selectOption('Pacific');
  const url = form.getByLabel('Treez URL').filter({ visible: true });
  await url.fill('   ');
  await form.getByRole('button', { name: 'Next' }).click();
  await expect(form.locator('.sf-error:not(:empty)')).toHaveText(['Complete this field.']);
  await expect(url).toBeFocused();
  await expect(tool(page, 'slack').locator('.empty')).not.toHaveText('Waiting for the ticket link.');

  await url.fill('wrenfold-larkhill');
  await form.getByRole('button', { name: 'Next' }).click();
  await expect(tool(page, 'slack').locator('.empty')).toHaveText('Waiting for the ticket link.');
});

test('Weedy: an Activity Note of only spaces stops Next', async ({ page }) => {
  await openWeedy(page);
  const panel = panelOf(page);
  await panel.getByLabel('What can I help you with?').selectOption('Update case status');
  await panel.getByRole('combobox', { name: 'Case Selection' }).fill('marble');
  await page.getByRole('option', { name: /Marble Otter/ }).click();
  await nextOf(page).click();
  await panel.getByLabel('Update to which status?').selectOption('Advance to Kickoff');
  await nextOf(page).click();
  await expect(panel.getByRole('heading', { name: 'Kickoff Status' })).toBeVisible();

  await panel.getByRole('textbox', { name: 'Kickoff Date' }).fill('4/15/2030');
  await panel.getByLabel('Kickoff Follow-Up Email').selectOption('Send Email');
  await panel.getByLabel('Activity Note').fill('   ');
  await nextOf(page).click();
  await expect(panel.locator('.sf-error:not(:empty)')).toContainText(['Complete this field.']);
  await expect(panel.getByRole('heading', { name: 'Kickoff Status' })).toBeVisible();
});
