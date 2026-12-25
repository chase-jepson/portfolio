import { expect, test, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { AFTER_DOUBLE_PRESS_MS, DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { caseField, DEMO, formOf, jumpTo, main, openDemo, playToQuietDay, tool, words } from './helpers/launch';
import { delayScripts, layoutShift } from './layout-shift';

const MAX_FIRST_LOAD = 90 * 1024;
const TOOLS = ['rocketlane', 'salesforce', 'jira', 'calendar', 'zapier', 'slack'];
const FRAMES = [[278, 480], [320, 480], [348, 675], [390, 675], [640, 675], [718, 675], [768, 675], [899, 675], [900, 614], [942, 614], [1024, 614], [1100, 720], [1440, 720]] as const;
const isSmall = (page: Page) => page.viewportSize()!.width < 900;
const look = async (page: Page, id: string) => {
  if (isSmall(page)) await page.locator(`#tab-${id}`).click();
};
const bodies = (page: Page) =>
  page.locator('.win__body').evaluateAll((all) => Object.fromEntries(all.map((body) => [(body as HTMLElement).dataset.part, body.textContent])));

test('one form, by hand: a ticket, its link, then the post, and the answer comes back', async ({ page }) => {
  await openDemo(page);
  const form = formOf(page);
  await form.getByLabel('Instance Request').selectOption('Request instance');
  await expect(form.getByLabel('Account Name')).toHaveValue('Wrenfold - Larkhill');
  await form.getByRole('button', { name: 'Next' }).click();
  await expect(form.locator('.sf-error:not(:empty)')).toHaveText(['Complete this field.']);
  await expect(form.getByLabel('Timezone')).toBeFocused();
  await form.getByLabel('Timezone').selectOption('Pacific');
  await form.getByRole('button', { name: 'Choose a date for Due Date' }).click();
  await page.getByRole('button', { name: 'May 30, 2024' }).click();
  await form.locator('#w-store-request-notes').fill('Two doors. <b>Ring</b> twice.');
  await form.getByRole('button', { name: 'Next' }).click();

  await expect(tool(page, 'slack').locator('.empty')).toHaveText('Waiting for the ticket link.');
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 10_000 });
  await expect(caseField(page, 'request_status')).toHaveText('Requested');
  await expect(caseField(page, 'ticket_link')).toHaveText('OPS-2041');
  await expect(tool(page, 'slack')).toContainText('Hi DevOps, please create a new instance for wrenfold-larkhill.');
  await expect(tool(page, 'jira')).toContainText('Additional Notes: Two doors. <b>Ring</b> twice.');

  await main(page).click();
  await expect(page.locator('.la-day')).toHaveText('Thu, May 30, 2024');
  const status = page.getByLabel('Status of OPS-2041');
  await status.selectOption('In Progress');
  await expect(words(page)).toContainText('Salesforce follows each move.', { timeout: 10_000 });
  await expect(caseField(page, 'request_status')).toHaveText('In Progress');
  await look(page, 'jira');
  await status.selectOption('Done');
  await expect(words(page)).toContainText('Nobody had to ask', { timeout: 10_000 });
  await expect(caseField(page, 'request_status')).toHaveText('Live');
  await expect(caseField(page, 'delivery')).toHaveText('5/30/2024');
  await expect(tool(page, 'salesforce')).toContainText('wrenfold-larkhill is ready!');
  await expect(tool(page, 'slack')).toContainText('@Robin Vale, Wrenfold - Larkhill is live.');
});

test('a choice made before the script runs stays, and its boxes open', async ({ page }) => {
  let release = () => {};
  const isReleased = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/*.js', async (route) => { await isReleased; await route.continue(); });
  await page.goto(DEMO, { waitUntil: 'commit' });
  const choice = formOf(page).getByLabel('Instance Request');
  await choice.selectOption('Request instance');
  await expect(formOf(page).getByLabel('Account Name')).toBeHidden();
  release();
  await expect(page.locator('#launch')).toHaveAttribute('data-ready', '');
  await expect(formOf(page).getByLabel('Account Name')).toBeVisible();
  await expect(formOf(page).getByLabel('Account Name')).toHaveValue('Wrenfold - Larkhill');
  await main(page, 'Fill it in for me').click();
  await main(page, 'Send it').click();
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 15_000 });
});

test('after Back, the form never shows a choice that the demo has forgotten', async ({ page }) => {
  await openDemo(page);
  await formOf(page).getByLabel('Instance Request').selectOption('Request instance');
  await page.goto('/404.html');
  await page.goBack();
  await expect(page.locator('#launch')).toHaveAttribute('data-ready', '');
  await page.waitForTimeout(500);
  const isChosen = (await formOf(page).getByLabel('Instance Request').inputValue()) !== '';
  await expect(formOf(page).getByLabel('Account Name')).toBeVisible({ visible: isChosen });
});

test('the orange button alone reaches the quiet day in eight presses, in about 20 seconds', async ({ page }) => {
  await openDemo(page);
  const start = Date.now();
  await playToQuietDay(page);
  expect(Date.now() - start).toBeLessThan(25_000);
  await expect(words(page)).toContainText('A broken automation looks exactly like a quiet day.');
});

test('the best moment: Kit says Done, and no other screen changes or complains', async ({ page }) => {
  await openDemo(page);
  await jumpTo(page, 'break');
  const before = await bodies(page);
  await page.getByLabel('Status of MIG-DEMO-07').selectOption('Done');
  await expect(words(page)).toContainText('Nothing new.', { timeout: 10_000 });
  await expect(main(page)).toHaveText('Show me', { timeout: 10_000 });
  const after = await bodies(page);
  expect(after.jira).toContain('Done');
  expect({ ...after, jira: '' }).toEqual({ ...before, jira: '' });
  await expect(caseField(page, 'migration_status')).toHaveText('Ready');
  await expect(page.locator('.is-lit')).toHaveCount(0);

  for (const id of ['jira', 'slack', 'calendar', 'rocketlane']) {
    await look(page, id);
    await page.locator(`[data-check="${id}"]`).click();
    await expect(page.locator(`[data-part="note-${id}"]`)).toBeVisible();
  }
  await look(page, 'salesforce');
  await page.locator('[data-check="salesforce"]').click();
  const lists = page.getByRole('dialog', { name: 'Jira says Done. Salesforce still says Ready.' });
  await expect(lists).toBeVisible();
  const salesforceWords = lists.locator('section', { has: page.getByRole('heading', { name: 'Words in Salesforce' }) }).locator('li');
  const known = ['Backlog', 'Preparation', 'In progress', 'Ready', 'Blocked'];
  await expect(salesforceWords).toHaveText([...known, '?']);
  await expect(salesforceWords.last().locator('.is-gap')).toHaveAccessibleName('A word is missing here');
  await lists.getByRole('button', { name: 'Blocked' }).click();
  await expect(lists).toContainText('Salesforce knows “Blocked”. Look again.');
  await lists.getByRole('button', { name: 'Done' }).click();
  await expect(salesforceWords).toHaveText([...known, 'Done']);
  await expect(salesforceWords.last().locator('.is-added')).toHaveText('Done');
  await lists.getByRole('button', { name: 'Send it again' }).click();
  await expect(words(page)).toContainText('They just didn’t share a word.', { timeout: 10_000 });
  await expect(words(page)).toContainText('This happened in April 2024. Salesforce turned down the updates, and the board looked fine.');
  await expect(caseField(page, 'migration_status')).toHaveText('Done');
});

test('every other status goes through, so the missing word is the only problem', async ({ page }) => {
  await openDemo(page);
  await jumpTo(page, 'break');
  await page.getByLabel('Status of MIG-DEMO-07').selectOption('Blocked');
  await expect(words(page)).toContainText('“Blocked” went through. Now set it to Done.', { timeout: 10_000 });
  await expect(caseField(page, 'migration_status')).toHaveText('Blocked');
  await expect(page.getByLabel('Status of MIG-DEMO-07')).toHaveCSS('color', 'rgb(41, 42, 46)');
  await look(page, 'jira');
  await page.getByLabel('Status of MIG-DEMO-07').selectOption('Done');
  await main(page, 'Show me').click({ timeout: 10_000 });
  await expect(page.locator('#lists-title')).toHaveText('Jira says Done. Salesforce still says Blocked.');
  await expect(page.locator('#lists-title')).toBeFocused();
});

test('while the word lists are open, nothing behind them takes the focus', async ({ page }) => {
  await openDemo(page);
  await jumpTo(page, 'break');
  await page.getByLabel('Status of MIG-DEMO-07').selectOption('Done');
  await main(page, 'Show me').click({ timeout: 10_000 });
  await expect(page.locator('#lists-title')).toBeFocused();
  const behind: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    const id = await page.evaluate(() => (document.activeElement!.closest('.desk__tabs, .win') ? document.activeElement!.id || document.activeElement!.className : null));
    if (id) behind.push(id);
  }
  expect(behind).toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send it again' }).click();
  await expect(page.locator('.desk [inert]')).toHaveCount(0);
});

test('drag the date: four tools agree, and two stores share a day', async ({ page }) => {
  await openDemo(page);
  await jumpTo(page, 'move');
  await expect(words(page)).toContainText('The data move is scheduled for the day before go-live.');
  const slider = page.getByRole('slider', { name: 'Go-live date' });
  const box = (await slider.boundingBox())!;
  const at = (index: number) => box.x + 11 + ((box.width - 22) * index) / 11;
  await page.mouse.move(at(4), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(at(7), box.y + box.height / 2, { steps: 5 });
  await expect(page.locator('[data-part="picked-day"]')).toHaveText('Fri, Jun 21');
  await page.mouse.move(at(8), box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(words(page)).toContainText('One date changed, and four tools agree.', { timeout: 10_000 });
  await expect(words(page)).toContainText('June 24');
  await expect(caseField(page, 'go_live')).toHaveText('6/25/2024');
  await expect(caseField(page, 'migration')).toHaveText('6/24/2024');
  await expect(tool(page, 'jira')).toContainText('Data move: Mon, Jun 24');
  await expect(tool(page, 'jira')).toContainText('Waiting for a barcode sample.');
  await expect(page.locator('.is-crowded')).toHaveCount(1);
  await expect(page.locator('.is-crowded')).toContainText('Finch');
  await expect(page.locator('.is-crowded')).toContainText('Larkhill');
});

test('a short laptop frame: after the date moves, Kit’s note is still in view on the ticket', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own sizes');
  await page.setViewportSize({ width: 942, height: 614 });
  await openDemo(page);
  await jumpTo(page, 'move');
  await main(page, 'Make it June 25').click();
  await expect(words(page)).toContainText('One date changed, and four tools agree.', { timeout: 10_000 });
  const seen = (selector: string) =>
    page.evaluate((selector) => {
      const room = document.querySelector('[data-part="jira"]')!.getBoundingClientRect();
      const part = document.querySelector(`[data-part="jira"] ${selector}`)!.getBoundingClientRect();
      return Math.max(0, Math.min(part.bottom, room.bottom) - Math.max(part.top, room.top)) / part.height;
    }, selector);
  expect(await seen('.ticket__box.is-typed'), 'Kit’s note').toBeGreaterThan(0.99);
  expect(await seen('[data-field="box"]'), 'the box that Zapier rewrote').toBeGreaterThan(0.99);
  await expect(tool(page, 'jira').locator('.is-typed')).toContainText('Waiting for a barcode sample.');
});

test('on a phone, a line under the window says what is rebuilt and what is this site’s own', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phones only');
  for (const [width, height] of [[348, 675], [278, 480]] as const) {
    await page.setViewportSize({ width, height });
    await openDemo(page);
    await jumpTo(page, 'watch');
    const foot = page.locator('.desk__foot');
    await expect(foot, `${width} by ${height}`).toBeVisible();
    await expect(foot).toContainText('Rebuilt from my notes');
    await expect(foot).toContainText('the Zapier list');
    const [line, pane, desk] = await Promise.all([foot, page.locator('.win:visible'), page.locator('.desk')].map(async (part) => (await part.boundingBox())!));
    expect(line!.y, `under the window at ${width}`).toBeGreaterThanOrEqual(pane!.y + pane!.height - 1);
    expect(line!.y + line!.height, `not cut off at ${width}`).toBeLessThanOrEqual(desk!.y + desk!.height + 1);
  }
});

test('another request, and a jump in the middle of it, never leave half a change', async ({ page }) => {
  await openDemo(page);
  const form = formOf(page);
  await form.getByLabel('Instance Request').selectOption('Deactivate instance');
  await expect(form.getByLabel('City')).toBeHidden();
  await form.getByRole('button', { name: 'Next' }).click();
  await main(page, 'Skip ahead').click();
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 10_000 });
  await expect(caseField(page, 'request_status')).toHaveText('Deactivation Requested');
  await expect(tool(page, 'slack')).toContainText('please confirm');
  await main(page).click();
  await main(page).click();
  await jumpTo(page, 'move');
  await expect(caseField(page, 'request_status')).toHaveText('Live');
  await expect(main(page)).toHaveText('Make it June 25');
  await expect(page.locator('.packet')).toHaveCount(0);
});

test('a deactivation stays a deactivation, until the guide names the way back', async ({ page }) => {
  await openDemo(page);
  await formOf(page).getByLabel('Instance Request').selectOption({ label: 'Deactivate instance' });
  await main(page, 'Send it').click();
  await main(page, 'Next: be the engineer').click({ timeout: 15_000 });
  await expect(words(page)).toContainText('The instance is deactivated. Set the ticket to Done.');
  await main(page, 'Set it to Done').click();
  await expect(main(page)).toHaveText('Next: the sample launch', { timeout: 15_000 });
  await expect(words(page)).toContainText('goes back to the sample request, a new instance.');
  await main(page).click();
  await expect(words(page)).toContainText('The owner wants to open a week later.');
});

test('the step button carries the request over, also while its changes still travel', async ({ page }) => {
  await openDemo(page);
  await formOf(page).getByLabel('Instance Request').selectOption({ label: 'Deactivate instance' });
  await main(page, 'Send it').click();
  await expect(main(page)).toHaveText('Skip ahead');
  await jumpTo(page, 'deliver');
  await look(page, 'jira');
  await expect(tool(page, 'jira')).toContainText('Deactivate instance');
  await expect(tool(page, 'jira')).not.toContainText('New Instance Request');
  await expect(words(page)).toContainText('The instance is deactivated. Set the ticket to Done.');
  await expect(page.locator('.packet')).toHaveCount(0);
});

for (const kind of DOUBLE_PRESSES) {
  test(`a double press on a step button keeps the request, and a later press starts the step again (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await openDemo(page);
    await formOf(page).getByLabel('Instance Request').selectOption({ label: 'Deactivate instance' });
    await main(page, 'Send it').click();
    await doublePress(page.locator('#go-deliver'), kind);
    await look(page, 'jira');
    await expect(tool(page, 'jira')).toContainText('Deactivate instance');
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await jumpTo(page, 'deliver');
    await look(page, 'jira');
    await expect(tool(page, 'jira')).toContainText('New Instance Request');
  });

  test(`a double press on the orange button fills the form and doesn’t send it (${kind})`, async ({ page }) => {
    skipWithoutTouch(kind);
    await openDemo(page);
    await doublePress(main(page, 'Fill it in for me'), kind);
    await expect(main(page)).toHaveText('Send it');
    await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
    await expect(main(page)).toHaveText('Send it');
    await main(page).click();
    await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 15_000 });
  });
}

test('two fast presses of Enter on the orange button both count: the form is filled in, then sent', async ({ page }) => {
  await openDemo(page);
  await main(page, 'Fill it in for me').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 15_000 });
});

test('inside the Zap: step 5 stops the second run, and without it the runs never end', async ({ page }) => {
  await openDemo(page);
  await jumpTo(page, 'look');
  const titles = ['Updated Issue', 'Parent Issue', 'Find User Record in Salesforce', 'Find Case Record in Salesforce', 'Status Match Filter', 'Update Record'];
  await expect(page.locator('.z-card__title')).toHaveText(titles.map((title, index) => `${index + 1}. ${title}`));
  await page.locator('#zap-2').click();
  await expect(page.locator('.z-says')).toContainText('Its three subtasks can’t change the case.');
  await page.locator('#zap-run').click();
  await expect(main(page)).toHaveText('Take step 5 out', { timeout: 15_000 });
  await expect(page.locator('.z-runs li')).toHaveText(['Run 1Updated', 'Run 2Filtered']);
  await expect(page.locator('.z-canvas li').nth(4)).toContainText('Filtered');
  await main(page).click();
  await expect.poll(async () => Number(await page.locator('.z-loops b').textContent())).toBeGreaterThan(12);
  await main(page, 'Put step 5 back').click();
  await expect(page.locator('.z-loops')).toHaveCount(0);
  await main(page, 'One more').click();
  await expect(page.locator('.is-nobody')).toHaveText(['The employee', 'The customer', 'The customer']);
  await main(page, 'Give it the names').click();
  await expect(page.locator('.is-name')).toHaveText(['Robin Vale', 'Mina Duarte', 'Owen Tashiro']);
  await page.getByRole('button', { name: 'First prompt' }).click();
  await expect(page.locator('.is-name')).toHaveCount(0);
});

test('Previous opens Weedy’s first question, and another job says where it lives', async ({ page }) => {
  await openDemo(page);
  const form = formOf(page);
  await form.getByRole('button', { name: 'Previous' }).click();
  await expect(form).toContainText('High, I\'m Weedy!');
  await form.getByLabel('What can I help you with?').selectOption('Set case reminder');
  await form.getByRole('button', { name: 'Next' }).click();
  await expect(words(page)).toContainText('That job is on the Weedy page.');
  await main(page, 'Fill it in for me').click();
  await form.getByRole('button', { name: 'Next' }).click();
  await expect(form.getByRole('heading', { name: 'Instance Management' })).toBeVisible();
  await form.getByRole('button', { name: 'Minimize Weedy' }).click();
  await expect(form).toBeHidden();
  await page.locator('#weedy-button').click();
  await expect(form).toBeVisible();
});

test('works with the keyboard alone', async ({ page }) => {
  test.skip(test.info().project.name === 'phone', 'phones have no Tab key');
  await openDemo(page);
  await main(page).focus();
  for (const name of ['Fill it in for me', 'Send it']) {
    await expect(main(page)).toHaveText(name);
    await page.keyboard.press('Enter');
  }
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 10_000 });
  await expect(main(page)).toBeFocused();

  await jumpTo(page, 'move');
  const slider = page.getByRole('slider', { name: 'Go-live date' });
  await slider.focus();
  for (let press = 0; press < 4; press += 1) await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Tue, Jun 25');
  await expect(words(page)).toContainText('June 24', { timeout: 10_000 });
  await expect(page.getByRole('slider', { name: 'Go-live date' })).toBeVisible();

  await jumpTo(page, 'break');
  await page.locator('#main-button').focus();
  await page.keyboard.press('Enter');
  await expect(main(page)).toHaveText('Show me', { timeout: 15_000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#lists-title')).toBeFocused();
  for (let stop = 0; stop < 6; stop += 1) await page.keyboard.press('Tab');
  await expect(page.locator('button[data-word="Done"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#send-again')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(main(page)).toHaveText('Next: look inside', { timeout: 10_000 });
  await expect(main(page)).toBeFocused();
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('a pending date change cannot complete Deliver after leaving Move', async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await openDemo(page);
    await jumpTo(page, 'move');
    const slider = page.getByRole('slider', { name: 'Go-live date' });
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Wed, Jun 19');
    await jumpTo(page, 'deliver');
    await page.clock.runFor(500);

    await expect(main(page)).toHaveText('Set it to Done');
    await expect(caseField(page, 'go_live')).toHaveText('6/18/2024');
    await expect(caseField(page, 'delivery')).toBeEmpty();
    const status = page.getByLabel('Status of OPS-2041');
    await expect(status).toHaveValue('In Queue');
    await status.selectOption('Done');
    await expect(caseField(page, 'delivery')).toHaveText('6/3/2024');
    await expect(main(page)).toHaveText('Next: move the launch');
  });

  test('each step is there at once, as a plain list', async ({ page }) => {
    await openDemo(page);
    const start = Date.now();
    await playToQuietDay(page);
    expect(Date.now() - start).toBeLessThan(6_000);
    await jumpTo(page, 'watch');
    await expect(tool(page, 'zapier').locator('.trail li')).toHaveCount(4);
    await expect(page.locator('.packet')).toHaveCount(0);
    await jumpTo(page, 'look');
    await main(page).click();
    await expect(page.locator('.z-runs li')).toHaveCount(2);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test('nothing runs off the side at any frame size, in every main state', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own sizes');
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tooWide = () =>
    page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.la-guide, .la-steps, .desk, .desk__tabs, .win__body, .win > header h2, .month li, .lists, .z-notes, .z-canvas, .z-card, .z-sub, .call, .call__result, .chip')]
        .filter((part) => part.getClientRects().length > 0 && part.scrollWidth > part.clientWidth + 1)
        .map((part) => `${part.className || part.tagName}: ${part.textContent!.trim().slice(0, 20)}`),
    );
  for (const [width, height] of FRAMES) {
    await page.setViewportSize({ width, height });
    await openDemo(page);
    const check = async (state: string) => expect.soft(await tooWide(), `${state} at ${width} by ${height}`).toEqual([]);
    await check('the form');
    await jumpTo(page, 'watch');
    for (const id of TOOLS) {
      await look(page, id);
      await check(`watch, ${id}`);
    }
    await jumpTo(page, 'move');
    await main(page).click();
    for (const id of TOOLS) {
      await look(page, id);
      await check(`move, ${id}`);
    }
    await jumpTo(page, 'break');
    await main(page).click();
    await check('search');
    await main(page).click();
    await check('lists');
    await jumpTo(page, 'look');
    await main(page).click();
    await check('zap');
    await main(page, 'Take step 5 out').click();
    await main(page, 'Put step 5 back').click();
    await main(page, 'One more').click();
    await main(page, 'Give it the names').click();
    await check('call');
  }
});

test('a phone shows one tool at a time, and follows the change', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own sizes');
  const shown = () => page.locator('.win:visible').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.tool));
  await page.setViewportSize({ width: 348, height: 675 });
  await openDemo(page);
  await jumpTo(page, 'watch');
  await expect(main(page)).toHaveText('Next: be the engineer', { timeout: 10_000 });
  expect(await shown()).toEqual(['slack']);
  await jumpTo(page, 'break');
  await main(page).click();
  for (const name of ['Show me', 'Show me the word', 'Send it again']) await main(page, name).click({ timeout: 15_000 });
  await expect(main(page)).toHaveText('Next: look inside', { timeout: 10_000 });
  expect(await shown()).toEqual(['salesforce']);
  await page.setViewportSize({ width: 718, height: 675 });
  expect(await shown()).toEqual(['salesforce', 'jira']);
});

test('tap targets are large enough on a phone', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phones only');
  await openDemo(page);
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#launch button, #launch select, #launch input')]
        .filter((element) => element.offsetParent && !element.closest('.z-canvas'))
        .map((element) => ({ name: element.id || element.textContent!.trim().slice(0, 20), height: element.getBoundingClientRect().height }))
        .filter(({ height }) => height < 40),
    );
  expect(await small()).toEqual([]);
  for (const step of ['deliver', 'move', 'break', 'look']) {
    await jumpTo(page, step);
    expect(await small(), step).toEqual([]);
  }
  await jumpTo(page, 'break');
  await main(page).click();
  await main(page, 'Show me').click({ timeout: 15_000 });
  expect(await small(), 'the two lists').toEqual([]);
});

test('the first load is light and never moves', async ({ page }) => {
  const { gzipBytes, files } = await demoWeight('dist', 'demos/launch-automation/index.html');
  expect(files.filter((file) => file.endsWith('.gif'))).toEqual([]);
  expect(gzipBytes).toBeLessThanOrEqual(MAX_FIRST_LOAD);
  await delayScripts(page);
  await page.goto(DEMO);
  await expect(page.locator('#launch')).toHaveAttribute('data-ready', '');
  expect(await layoutShift(page)).toBe(0);
});

test('validation and minimizing the form leave the project page in place', async ({ page }) => {
  await page.goto('/work/launch-automation/');
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('#launch')).toHaveAttribute('data-ready', '');
  const form = formOf(frame);
  await form.getByLabel('Instance Request').selectOption('Request instance');
  const next = form.getByRole('button', { name: 'Next' });
  const scrollY = () => page.evaluate(() => window.scrollY);

  await page.evaluate((y) => window.scrollBy(0, y - 12), (await next.boundingBox())!.y);
  const beforeError = await scrollY();
  await next.click();
  await expect(form.getByLabel('Timezone')).toBeFocused();
  expect.soft(await scrollY()).toBe(beforeError);
  const error = await form.locator('[data-box="timezone"]').boundingBox();
  const body = await form.locator('[data-part="body"]').boundingBox();
  expect(error!.y).toBeGreaterThanOrEqual(body!.y);
  expect(error!.y + error!.height).toBeLessThanOrEqual(body!.y + body!.height);

  const minimize = form.getByRole('button', { name: 'Minimize Weedy' });
  await page.evaluate((y) => window.scrollBy(0, y - window.innerHeight + 100), (await minimize.boundingBox())!.y);
  const beforeMinimize = await scrollY();
  const launcher = frame.locator('#weedy-button');
  await expect(minimize).toBeInViewport({ ratio: 1 });
  await expect(launcher).not.toBeInViewport();
  await minimize.click();
  await expect(launcher).toBeFocused();
  expect(await scrollY()).toBe(beforeMinimize);
});

test('the project page has all its parts, and the demo runs in its frame', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/work/launch-automation/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Implementation Automation');
  await expect(page.locator('.breadcrumb')).toContainText('Treez');
  await expect(page.locator('.highlight')).toHaveCount(4);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('#launch')).toHaveAttribute('data-ready', '');
  await expect(formOf(frame)).toContainText('Instance Management');
  await main(frame, 'Fill it in for me').click();
  await main(frame, 'Send it').click();
  await expect(main(frame)).toHaveText('Next: be the engineer', { timeout: 15_000 });
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});
