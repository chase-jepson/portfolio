import { expect, test, type FrameLocator, type Page } from '@playwright/test';

const ABOVE_THE_FRAME = 600;
const FRAME = { width: 1038, height: 720 };
const TAB_STOPS_IN_DIALOG = 6;

async function demoInAFrame(page: Page, path: string) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/demos/placeholder/');
  await page.setContent(`<body style="margin:0"><div style="height:${ABOVE_THE_FRAME}px"></div>
    <iframe src="${path}" title="Demo" style="display:block;width:${FRAME.width}px;height:${FRAME.height}px;border:0"></iframe>
    <div style="height:2000px"></div></body>`);
  return page.frameLocator('iframe');
}

async function galleryInAFrame(page: Page, brandsAt = 0) {
  const frame = await demoInAFrame(page, '/demos/kit/');
  await expect(frame.locator('astro-island[ssr]')).toHaveCount(0);
  await frame.locator('#brands').evaluate((brands, at) => window.scrollTo(0, brands.getBoundingClientRect().top + window.scrollY - at), brandsAt);
  return frame;
}

const focusQuietly = (frame: FrameLocator, name: string) => frame.getByRole('button', { name, exact: true }).first().evaluate((button) => button.focus({ preventScroll: true }));

async function pressesThatScrollThePage(page: Page, keys: readonly string[]) {
  const moved: string[] = [];
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(50);
    const y = await page.evaluate(() => window.scrollY);
    if (y !== 0) moved.push(`${key}: ${y} px`);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  return moved;
}

test.beforeEach(() => {
  test.skip(test.info().project.name === 'phone', 'a phone shows the demo alone; the frame here is laptop-sized');
});

test('the row menu, the dialog, and its drop-down never scroll the page around the demo', async ({ page }) => {
  const frame = await galleryInAFrame(page);
  await focusQuietly(frame, 'More actions for Copper Ketle');
  const menu = await pressesThatScrollThePage(page, ['Enter', 'ArrowDown', 'End', 'Escape']);
  await expect(frame.getByRole('menu')).toHaveCount(0);

  const reassign = await pressesThatScrollThePage(page, ['Enter', 'ArrowDown', 'Enter']);
  const dialog = frame.locator('dialog[open]');
  await expect(dialog).toHaveCount(1);
  const tabs = Array.from({ length: TAB_STOPS_IN_DIALOG }, () => 'Tab');
  const inDialog = await pressesThatScrollThePage(page, [...tabs, ...tabs.map(() => 'Shift+Tab')]);

  await dialog.getByRole('button', { name: 'Reassign to' }).evaluate((button) => button.focus({ preventScroll: true }));
  const dropDown = await pressesThatScrollThePage(page, ['ArrowDown', 'ArrowDown', 'End', 'Enter']);
  await expect(frame.getByRole('listbox')).toHaveCount(0);
  expect({ menu, reassign, inDialog, dropDown }).toEqual({ menu: [], reassign: [], inDialog: [], dropDown: [] });
});

test('the arrow keys in a row of tabs never scroll the page around the demo', async ({ page }) => {
  const frame = await galleryInAFrame(page, 400);
  await frame.locator('#brands').getByRole('tab').first().evaluate((tab) => tab.focus({ preventScroll: true }));
  expect(await pressesThatScrollThePage(page, ['ArrowRight', 'ArrowRight', 'End', 'Home'])).toEqual([]);
});

test("the Salesforce look's date box never scrolls the page around the demo", async ({ page }) => {
  const frame = await demoInAFrame(page, '/demos/weedy/');
  await expect(frame.locator('#weedy')).toHaveAttribute('data-ready', '');
  const panel = frame.getByRole('dialog', { name: 'Weedy' });
  await panel.getByLabel('What can I help you with?').selectOption('Update case status');
  const search = panel.getByRole('combobox', { name: 'Case Selection' });
  await search.fill('marble');
  await expect(frame.getByRole('option', { name: /Marble Otter/ })).toBeVisible();
  await search.press('Enter');
  await panel.locator('[data-action="next"]').click();
  await panel.getByLabel('Update to which status?').selectOption('Advance to Kickoff');
  await panel.locator('[data-action="next"]').click();
  await expect(panel.getByRole('heading', { name: 'Kickoff Status' })).toBeVisible();
  const opener = panel.getByRole('button', { name: 'Choose a date for Kickoff Date' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await opener.evaluate((button) => button.focus({ preventScroll: true }));
  const picked = await pressesThatScrollThePage(page, ['Enter', 'ArrowRight', 'Enter']);
  await opener.evaluate((button) => button.focus({ preventScroll: true }));
  const escaped = await pressesThatScrollThePage(page, ['Enter', 'Escape']);
  expect({ picked, escaped }).toEqual({ picked: [], escaped: [] });
});
