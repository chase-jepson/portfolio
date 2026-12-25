import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { demoWeight } from './helpers/demo-weight';
import { DEMO, fillAndNext, nextOf, openDemo, panelOf, pickDay } from './helpers/weedy';
import { delayScripts, layoutShift } from './layout-shift';

const KICKOFF = ['Opening screen', 'Update Status', 'Kickoff Status'];
const MAX_FIRST_LOAD = 90 * 1024;
const FRAMES = [[278, 480], [320, 568], [348, 675], [388, 730], [598, 675], [640, 675], [686, 760], [861, 675], [942, 614], [1038, 720]] as const;
const SMALL_PHONE = { width: 278, height: 480 };
const PHONE = { width: 348, height: 675 };
const DESKTOP = { width: 1038, height: 720 };
const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const card = (page: Page) => page.getByRole('complementary', { name: 'What Weedy did' });

async function becomeNadia(page: Page) {
  if (isPhone(page)) await pickDay(page, 'Rate the handoff, the other half · Customer success');
  else await page.getByRole('button', { name: 'Customer success manager' }).click();
}

function recordGifs(page: Page): string[] {
  const names: string[] = [];
  page.on('request', (request) => {
    const name = /\/([a-z-]+)\.[\w-]+\.gif/.exec(new URL(request.url()).pathname)?.[1];
    if (name) names.push(name);
  });
  return names;
}

test('empty Next marks the menu and preserves the gray case lookup border', async ({ page }) => {
  await openDemo(page);
  const panel = panelOf(page);
  await nextOf(page).click();
  const errors = panel.locator('.sf-error:not(:empty)');
  await expect(errors).toHaveText(['Please select a choice.', 'A value is required.']);
  await expect(errors.first()).toHaveCSS('color', 'rgb(186, 5, 23)');
  await expect(panel.getByLabel('What can I help you with?')).toBeFocused();
  await expect(panel.getByRole('combobox', { name: 'Case Selection' })).toHaveCSS('border-color', 'rgb(116, 116, 116)');
});

test('record a kickoff by hand: five answers, seven changes, one email', async ({ page }) => {
  await openDemo(page);
  const panel = panelOf(page);
  await expect(panel).toContainText("High, I'm Weedy! I'm your personal Implementation assistant");

  await panel.getByLabel('What can I help you with?').selectOption('Update case status');
  await panel.getByRole('combobox', { name: 'Case Selection' }).fill('marble');
  await page.getByRole('option', { name: /Marble Otter/ }).click();
  await expect(panel.locator('[data-box="case"]')).toContainText('00012041');
  await nextOf(page).click();

  await expect(panel).toContainText('Current Status: Assigned');
  await panel.getByLabel('Update to which status?').selectOption('Advance to Kickoff');
  await nextOf(page).click();

  await expect(panel.getByRole('heading', { name: 'Kickoff Status' })).toBeVisible();
  await nextOf(page).click();
  await expect(panel.locator('.sf-error:not(:empty)')).toHaveText(['Complete this field.', 'Complete this field.']);
  await expect(panel.getByLabel('Kickoff Follow-Up Email')).toBeFocused();

  await panel.getByRole('textbox', { name: 'Kickoff Date' }).fill('4/15/2030');
  await panel.getByLabel('Kickoff Follow-Up Email').selectOption('Send Email');
  await panel.getByLabel('Activity Note').fill('Kickoff done. <b>Two</b> managers.');
  await nextOf(page).click();
  await expect(panel.locator('.sf-error:not(:empty)')).toHaveText(['Kickoff date must be within the last 4 days']);

  await panel.getByRole('button', { name: 'Choose a date for Kickoff Date' }).click();
  await page.getByRole('button', { name: 'Apr 25, 2030' }).click();
  await expect(panel.getByRole('textbox', { name: 'Kickoff Date' })).toHaveValue('Apr 25, 2030');
  await nextOf(page).click();

  await expect(panel).toContainText('All Done!');
  await expect(card(page).getByRole('heading')).toHaveText('5 answers on the Kickoff screen. 7 changes. 1 email.');
  await expect(card(page).locator('li')).toHaveCount(8);

  await card(page).getByRole('button', { name: 'See the whole page' }).click();
  await expect(panel).toBeHidden();
  const behind = page.getByRole('region', { name: 'The page behind the panel' });
  await expect(behind.locator('.sf-facts [data-field="kickoff_date"].is-lit')).toContainText('4/25/2030');
  await expect(behind.locator('.sf-path .is-current')).toHaveText('Kickoff');
  await expect(behind.locator('[data-entry].is-lit')).toHaveCount(2);
  await expect(behind.locator('.sf-details [data-field="last_activity_note"]')).toContainText('Kickoff done. <b>Two</b> managers.');
  await behind.getByText('Kickoff Follow-up').click();
  await expect(behind.locator('.sf-entry__more')).toContainText('Our target for opening day is 6/3/2030.');
});

const watchLights = (page: Page) =>
  page.evaluate(() => {
    const seen: { name: string; at: number }[] = [];
    Object.assign(window, { lights: seen });
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const { classList, dataset } = target as HTMLElement;
        const name = dataset.field ?? (dataset.entry && [...classList].find((one) => one.startsWith('sf-entry--')));
        if (name && classList.contains('is-lit') && !seen.some((one) => one.name === name)) seen.push({ name, at: performance.now() });
      }
    }).observe(document.querySelector('[data-part="page"]')!, { attributes: true, attributeFilter: ['class'], subtree: true });
  });

test('the best moment: exactly seven changes and one email light up on the case page, one by one', async ({ page }) => {
  await page.setViewportSize(isPhone(page) ? PHONE : DESKTOP);
  await openDemo(page);
  const behind = page.locator('[data-part="page"]');
  const saved = (name: string) => behind.locator(`.sf-details [data-field="${name}"] .sf-value`);
  await fillAndNext(page, KICKOFF.slice(0, 2));
  await expect(panelOf(page)).toContainText('Kickoff Status');
  await expect(behind.locator('.sf-path .is-current')).toHaveText('Assigned');
  await expect(saved('kickoff_date')).toBeEmpty();
  await expect(behind.locator('.is-lit')).toHaveCount(0);

  await watchLights(page);
  await fillAndNext(page, KICKOFF.slice(2));
  const lights = () => page.evaluate(() => (window as unknown as { lights: { name: string; at: number }[] }).lights);
  await expect.poll(async () => (await lights()).map(({ name }) => name)).toEqual([
    'status',
    'kickoff_date',
    'probability',
    'last_activity',
    'last_activity_note',
    'kickoff_email_sent',
    'sf-entry--note',
    'sf-entry--email',
  ]);
  const times = (await lights()).map(({ at }) => at);
  expect(times.at(-1)! - times[0]!, 'one after the other, slow enough to follow').toBeGreaterThan(600);

  await expect(behind.locator('.sf-path .is-current')).toHaveText('Kickoff');
  const note = 'Kickoff done. Two managers, one shared calendar.';
  const values = { status: 'Kickoff', kickoff_date: '4/25/2030', probability: '30%', last_activity: '4/26/2030', last_activity_note: note };
  for (const [name, value] of Object.entries(values)) await expect(saved(name), name).toHaveText(value);
  await expect(saved('kickoff_email_sent').getByRole('img', { name: 'Yes' })).toHaveCount(1);
  await expect(behind.locator('[data-field="projected_go_live"].is-lit, [data-field="description"].is-lit')).toHaveCount(0);
  await expect(card(page)).toContainText('Nobody typed the status or the 30%.');
});

const isSeen = (page: Page | FrameLocator, selector: string) =>
  page.locator(selector).first().evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const middle = [x + width / 2, y + height / 2] as const;
    if (middle[1] < 0 || middle[1] > innerHeight || middle[0] < 0 || middle[0] > innerWidth) return false;
    const top = document.elementFromPoint(...middle);
    return Boolean(top && (element.contains(top) || top.contains(element)));
  });

const LAPTOP = { width: 942, height: 614 };
const AT_KICKOFF = ['.sf-path .is-current', '.sf-facts [data-field="kickoff_date"]', '.sf-facts [data-field="probability"]', '.w-gif', '.g-card h2'];
const WHOLE_PATH = ['.sf-path li:has-text("Live")', '.sf-path li:has-text("Closed")', '.sf-path [data-action="advance"]'];
const AT_VISIT = ['.sf-facts [data-field="last_check_in"]', '.sf-facts [data-field="last_on_site_visit"]', '.w-gif', '.g-card h2'];
const VISIT_DATES = ['Last AM Check-In Date', 'Last On-Site Visit Date'];
const VISIT_LIST = ['.w-gif', '.g-card h2', ...VISIT_DATES.map((label) => `.g-card li:has-text("${label}")`), '.g-card li:last-child'];
const STORE_VISIT = 'Log a store visit · Customer success';
const BEST_MOMENTS = {
  phone: [
    { size: PHONE, day: null, selectors: ['.w-gif', '.g-card h2'] },
    { size: SMALL_PHONE, day: null, selectors: ['.w-gif', '.g-card h2'] },
    { size: PHONE, day: STORE_VISIT, selectors: VISIT_LIST },
    { size: SMALL_PHONE, day: STORE_VISIT, selectors: VISIT_LIST },
  ],
  laptop: [{ size: LAPTOP, day: null, selectors: AT_KICKOFF }, { size: LAPTOP, day: STORE_VISIT, selectors: AT_VISIT }],
  desktop: [{ size: DESKTOP, day: null, selectors: [...AT_KICKOFF, ...WHOLE_PATH, '.g-card .is-main'] }, { size: DESKTOP, day: STORE_VISIT, selectors: AT_VISIT }],
} as const;
const VISIT = ['Opening screen', 'Log Activity', 'Upload Related Files'];

test('the best moment is in view, not under the panel', async ({ page }) => {
  test.setTimeout(60_000);
  for (const { size, day, selectors } of BEST_MOMENTS[test.info().project.name as keyof typeof BEST_MOMENTS]) {
    await page.setViewportSize(size);
    await openDemo(page);
    if (day) await pickDay(page, day);
    await fillAndNext(page, day ? VISIT : KICKOFF);
    await expect(card(page)).toBeVisible();
    await page.waitForTimeout(1600);
    for (const selector of selectors) {
      expect.soft(await isSeen(page, selector), `${selector} at ${size.width} by ${size.height}${day ? `, ${day}` : ''}`).toBe(true);
    }
    if (!day || !isPhone(page)) continue;
    for (const label of VISIT_DATES) {
      const value = card(page).locator('li', { hasText: label }).locator('span');
      expect.soft(await value.evaluate((element) => element.scrollWidth <= element.clientWidth), `${label} whole at ${size.width} by ${size.height}`).toBe(true);
    }
  }
});

test('on the smallest phone, "Fill it in for me" shows the box it filled', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.setViewportSize(SMALL_PHONE);
  await openDemo(page);
  await page.getByRole('button', { name: 'Fill it in for me' }).click();
  await expect(panelOf(page).getByLabel('What can I help you with?')).toHaveValue('update_status');
  await expect.poll(() => isSeen(page, '#w-home-option')).toBe(true);
});

test('validation, autofill and pencil edits scroll only inside the demo', async ({ page }) => {
  await page.setViewportSize({ width: isPhone(page) ? 320 : page.viewportSize()!.width, height: 480 });
  await page.goto('/work/weedy/');
  const iframe = page.locator('.demo-panel iframe:visible');
  const frame = iframe.contentFrame();
  const showTop = () => iframe.evaluate((el) => {
    window.scrollBy(0, el.getBoundingClientRect().top - (innerHeight - 180));
    return window.scrollY;
  });
  const scrollY = () => page.evaluate(() => window.scrollY);
  const before = await showTop();
  await expect(frame.locator('#weedy')).toHaveAttribute('data-ready', '');
  await nextOf(frame).dispatchEvent('click');
  await expect(frame.locator('#w-home-option')).toBeFocused();
  expect.soft(await isSeen(frame, '#w-home-option')).toBe(true);
  expect.soft(await isSeen(frame, '#w-home-option-error')).toBe(true);
  expect.soft(await scrollY(), 'first invalid field').toBe(before);

  const beforeFill = await showTop();
  await frame.locator('[data-action="fill"]').dispatchEvent('click');
  await expect(nextOf(frame)).toBeFocused();
  await expect(frame.locator('#w-home-option')).toHaveValue('update_status');
  expect.soft(await isSeen(frame, '#w-home-option')).toBe(true);
  expect.soft(await scrollY(), 'autofill and Next').toBe(beforeFill);

  await frame.locator('select[data-action="scenario"]').selectOption('by-hand');
  const beforeEdit = await showTop();
  await frame.getByRole('button', { name: 'Edit Description' }).dispatchEvent('click');
  await expect(frame.locator('#case-description')).toBeFocused();
  expect.soft(await isSeen(frame, '#case-description')).toBe(true);
  expect(await scrollY(), 'pencil edit').toBe(beforeEdit);
});

test('"Fill it in for me" reaches the best moment in six presses', async ({ page }) => {
  await openDemo(page);
  await fillAndNext(page, KICKOFF);
  await expect(card(page).getByRole('heading')).toHaveText('5 answers on the Kickoff screen. 7 changes. 1 email.');
  await expect(card(page).locator('li').first()).toHaveCSS('opacity', '1');
});

test('after "Fill it in for me", the guide names the button to press, for as long as that is right', async ({ page }) => {
  await openDemo(page);
  const says = page.locator('[data-part="hint"]');
  const fill = page.getByRole('button', { name: 'Fill it in for me' });
  const start = await says.innerText();
  await fill.click();
  await expect(says).toHaveText('Filled in. Now press Next in Weedy’s panel.');
  await panelOf(page).getByLabel('What can I help you with?').selectOption('');
  await expect(says).toHaveText(start);
  await fill.click();
  await nextOf(page).click();
  await expect(panelOf(page)).toContainText('Current Status: Assigned');
  await expect(says).toHaveText(start);
  await fill.click();
  await expect(says).toHaveText('Filled in. Now press Next in Weedy’s panel.');
  await panelOf(page).getByRole('button', { name: 'Previous' }).click();
  await expect(says).toHaveText(start);
});

test('the old way: the page answers with my message, and offers Weedy', async ({ page }) => {
  await openDemo(page);
  await pickDay(page, 'Do it by hand · Implementation');
  await expect(panelOf(page)).toBeHidden();
  await page.getByRole('button', { name: 'Mark Status as Complete' }).click();
  const words = 'Please use Weedy to update the Status and Kickoff Date once you have completed the Kickoff meeting.';
  await expect(page.getByRole('alert')).toContainText(words);

  await page.getByRole('button', { name: 'Edit Kickoff Date' }).click();
  await page.locator('#case-kickoff_date').fill('4/25/2030');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(words);
  await expect(page.locator('#case-kickoff_date')).toHaveValue('Apr 25, 2030');

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Description' }).click();
  await page.locator('#case-description').fill('Two doors.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.sf-toast')).toContainText('Case "00012041" was saved.');
  await expect(page.locator('.sf-details [data-field="description"].is-lit')).toContainText('Two doors.');

  await page.getByRole('button', { name: 'Use Weedy instead' }).click();
  await expect(panelOf(page)).toContainText("High, I'm Weedy!");
});

test('an impossible date gets an error, and the saved date stays', async ({ page }) => {
  await openDemo(page);
  await pickDay(page, 'Do it by hand · Implementation');
  const saved = page.locator('.sf-details [data-field="project_start"] .sf-value');
  const box = page.locator('#case-project_start');
  const edit = async (typed: string) => {
    await page.getByRole('button', { name: 'Edit Project Start Date' }).click();
    await box.fill(typed);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
  };
  await edit('4/25/2030');
  await expect(saved).toContainText('4/25/2030');

  await edit('2/29/2027');
  await expect(page.getByRole('alert')).toContainText('Your entry does not match the allowed format Dec 31, 2030.');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('2/29/2027');
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('[data-part="hint"]')).toHaveText('That day doesn’t exist, or isn’t written as a date. Nothing was saved.');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(saved).toContainText('4/25/2030');

  await edit('');
  await expect(saved).toBeEmpty();
});

test('a reminder of your own changes no record, so the hint does not send anybody to look for one', async ({ page }) => {
  await openDemo(page);
  await pickDay(page, 'Set a reminder · Customer success');
  const behind = page.locator('[data-part="page"]');
  await expect(behind).toContainText('Quiet Harbor');
  const before = await behind.innerText();
  await fillAndNext(page, ['Opening screen', 'Set Reminder']);
  await expect(card(page)).toContainText('The reminder is your own task. It links to no account.');
  await expect(page.locator('[data-part="hint"]')).toHaveText('This time, the page behind Weedy stays the same. The list shows what was saved.');
  expect(await behind.innerText()).toBe(before);
  await expect(behind.locator('.is-lit')).toHaveCount(0);
});

test('on a phone, the guide offers the whole page while Weedy covers it', async ({ page }) => {
  const see = page.locator('.guide').getByRole('button', { name: 'See the whole page' });
  for (const size of isPhone(page) ? [SMALL_PHONE, PHONE] : [DESKTOP]) {
    await page.setViewportSize(size);
    await openDemo(page);
    await expect(see).toBeHidden();
    await fillAndNext(page, KICKOFF);
    await expect(card(page)).toBeVisible();
    if (!isPhone(page)) {
      await expect(see).toBeHidden();
      continue;
    }
    await expect(see).toBeInViewport({ ratio: 1 });
    expect((await see.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await see.click();
    await expect(panelOf(page)).toBeHidden();
    await expect(see).toBeHidden();
    await expect(page.locator('.sf-path .is-current')).toHaveText('Kickoff');
    await expect(page.locator('.sf-path')).toBeInViewport();

    await pickDay(page, 'Ask for a store system · Implementation');
    const fill = page.getByRole('button', { name: 'Fill it in for me' });
    await expect(async () => {
      if (await fill.isVisible()) await fill.click();
      await nextOf(page).click();
      await expect(card(page)).toBeVisible({ timeout: 700 });
    }).toPass();
    await expect(see).toBeInViewport({ ratio: 1 });
    await expect(fill).toBeHidden();
    await see.click();
    await expect(fill).toBeVisible();
    await page.getByRole('button', { name: 'Weedy', exact: true }).click();
    await expect(panelOf(page)).toBeVisible();
    await expect(fill).toBeVisible();
    await expect(see).toBeHidden();
  }
});

test('a running store can not go on hold', async ({ page }) => {
  await openDemo(page);
  await pickDay(page, 'A store that can’t go on hold · Implementation');
  await fillAndNext(page, ['Opening screen']);
  const panel = panelOf(page);
  await panel.getByLabel('Update to which status?').selectOption('On Hold');
  await expect(panel.getByLabel('On Hold Reason')).toBeHidden();
  await panel.getByLabel('Is this Treez instance paused or deactivated?').selectOption('Paused');
  await expect(panel.getByLabel('On Hold Reason')).toBeVisible();
  await panel.getByLabel('Is this Treez instance paused or deactivated?').selectOption('No');
  await expect(panel.getByLabel('On Hold Reason')).toBeHidden();
  await nextOf(page).click();
  await expect(card(page).getByRole('heading')).toHaveText('1 answer on the Update Status screen. Nothing changed.');
  await expect(card(page)).toContainText('A store with a running system can’t go on hold.');
});

test('the second version: rate the handoff, then log a visit', async ({ page }) => {
  const gifs = recordGifs(page);
  await openDemo(page);
  await becomeNadia(page);
  await expect(panelOf(page)).toContainText("High Nadia, I'm Weedy!");
  await expect(panelOf(page).getByRole('radio', { name: 'None/Refresh Screen' })).toBeChecked();
  await fillAndNext(page, ['Opening screen', 'Internal Feedback Survey']);
  await expect(panelOf(page)).toContainText('Thank You! Feedback has been logged');
  await expect(panelOf(page).locator('.w-gif img')).toHaveAttribute('src', /thank-you.*\.gif/);

  await card(page).getByRole('button', { name: 'Next: Log a store visit' }).click();
  await fillAndNext(page, ['Opening screen', 'Log Activity', 'Upload Related Files']);
  await expect(panelOf(page)).toContainText('Thank You! Activity has been logged');
  const [figure, body] = [panelOf(page).locator('.w-gif'), panelOf(page).locator('[data-part="body"]')];
  const [inner, outer] = [(await figure.boundingBox())!, (await body.boundingBox())!];
  expect(inner.x).toBeGreaterThanOrEqual(outer.x);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
  expect(Math.abs(inner.x + inner.width / 2 - outer.x - outer.width / 2), 'the GIF is centered').toBeLessThan(12);
  await expect(card(page).locator('li')).toHaveCount(3);
  await expect(page.locator('.sf-facts [data-field="last_on_site_visit"] dd')).toHaveText('6/13/2030');
  expect(new Set(gifs)).toEqual(new Set(['weedy', 'thank-you', 'typing-cat']));
});

test('each day in the Try list says which version it is', async ({ page }) => {
  await openDemo(page);
  const days = await page.locator('select[data-action="scenario"] option').evaluateAll((options) =>
    options.map((option) => ({ group: (option.parentElement as HTMLOptGroupElement).label, text: option.textContent!.trim() })),
  );
  const isSecond = (group: string) => group.startsWith('Customer success manager');
  expect(days.filter(({ group }) => isSecond(group)).length).toBeGreaterThan(5);
  expect(days.filter(({ group }) => !isSecond(group)).length).toBeGreaterThan(20);
  for (const { group, text } of days) {
    const version = isSecond(group) ? 'Customer success' : 'Implementation';
    expect.soft(text, group).toMatch(new RegExp(`\\S · ${version}$`));
    expect.soft(group, text).toMatch(new RegExp(`^${version} manager: \\S`));
  }
});

test('picking another day while Weedy works wins over the old answer', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: 'Fill it in for me' }).click();
  const wasWorking = await page.evaluate(() => {
    document.querySelector<HTMLElement>('#weedy-panel [data-action="next"]')!.click();
    const isWorking = document.querySelector('.sf-spinner') !== null;
    const days = document.querySelector<HTMLSelectElement>('select[data-action="scenario"]')!;
    days.value = 'late';
    days.dispatchEvent(new Event('change', { bubbles: true }));
    return isWorking;
  });
  expect(wasWorking).toBe(true);
  await page.waitForTimeout(600);
  await expect(panelOf(page).locator('[data-part="body"]')).toHaveAttribute('aria-label', 'Opening screen');
  await expect(page.locator('.sf-record h2')).toHaveText('Quiet Harbor - New Shop Onboarding');
});

test('says so when the second version does not load', async ({ page }) => {
  let isLoaded = false;
  page.on('load', () => (isLoaded = true));
  await page.route(/_astro\/role\..*\.js$/, (route) => route.abort());
  await openDemo(page);
  await expect.poll(() => isLoaded).toBe(true);
  await becomeNadia(page);
  await expect(page.locator('[data-part="hint"]')).toHaveText('The second version did not load. Reload the page to try again.');
  await expect(panelOf(page)).toContainText('personal Implementation assistant');
});

test('every reaction is a surprise: nothing announces it, and its GIF loads only at its moment', async ({ page }) => {
  test.setTimeout(60_000);
  const gifs = recordGifs(page);
  await openDemo(page);
  await expect(page.locator('.guide')).not.toContainText(/gif|reaction|\d\/\d/i);
  const days: [string, string, string[]][] = [
    ['Log a store visit · Customer success', 'Thank You! Activity has been logged', ['Opening screen', 'Log Activity', 'Upload Related Files']],
    ['Rate the handoff, the other half · Customer success', 'Thank You! Feedback has been logged', ['Opening screen', 'Internal Feedback Survey']],
    ['Set a reminder · Customer success', 'Thank You! Reminder has been set', ['Opening screen', 'Set Reminder']],
    ['From the November 2022 menu · Customer success', 'Thank You! Projected churn note has been logged', ['Opening screen', 'Churn Information']],
  ];
  for (const [day, words, screens] of days) {
    await pickDay(page, day);
    await fillAndNext(page, screens);
    await expect(panelOf(page)).toContainText(words);
  }
  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  const contacts = page.getByRole('dialog', { name: 'Contacts' });
  await expect(contacts).toContainText('Added for this site');
  await expect(contacts).not.toContainText(/gif/i);
  const jobs = [
    ['Create a contact', 'Contact Created, nice job!'],
    ['Update a contact', 'Contact Updated, keep up the good work!'],
    ['Deactivate a contact', 'Contact Deactivated, Adios Pat!'],
  ] as const;
  for (const [job, words] of jobs) {
    await contacts.getByText(job, { exact: true }).click();
    await contacts.getByRole('button', { name: 'Next' }).click();
    await expect(contacts).toContainText(words);
    await contacts.getByRole('button', { name: 'Finish' }).click();
  }
  await expect.poll(() => [...new Set(gifs)]).toEqual([
    'weedy', 'typing-cat', 'thank-you', 'noted', 'computer-kid', 'thumbs-up', 'great-success', 'bye-bye-bye',
  ]);
});

test('keyboard: a step on the path and a role keep the focus when their part is drawn again', async ({ page }) => {
  test.skip(isPhone(page), 'phones have no Tab key');
  await openDemo(page);
  const step = page.getByRole('button', { name: 'Kickoff', exact: true });
  await step.press('Enter');
  await expect(step).toBeFocused();
  const role = page.locator('.g-roles').getByRole('button', { name: 'Customer success manager' });
  await role.press('Enter');
  await expect(role).toHaveAttribute('aria-pressed', 'true');
  await expect(role).toBeFocused();
});

test('works with the keyboard alone', async ({ page }) => {
  test.skip(isPhone(page), 'phones have no Tab key');
  await openDemo(page);
  const panel = panelOf(page);
  await panel.getByLabel('What can I help you with?').focus();
  await page.keyboard.type('Update case');
  await page.keyboard.press('Tab');
  await page.keyboard.type('fig');
  await expect(page.getByRole('option', { name: /Wandering Fig/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(panel.locator('[data-box="case"]')).toContainText('00012069');
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: /^Clear Case Selection/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(panel).toContainText('Current Status: Live');

  await pickDay(page, 'Set a reminder · Implementation');
  await fillAndNext(page, ['Opening screen']);
  const date = panel.getByRole('textbox', { name: 'Reminder Date' });
  await date.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Apr 26, 2030' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'May 3, 2030' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(date).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(date).toHaveValue('Apr 27, 2030');

  await panel.getByRole('button', { name: 'Minimize Weedy' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.sf-utility').getByRole('button', { name: 'Weedy' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(date).toHaveValue('Apr 27, 2030');
});

test('turning on reduced motion stops an animation already playing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openDemo(page);
  const image = panelOf(page).locator('.w-gif img');
  await expect(image).toHaveAttribute('src', /weedy.*\.gif/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(image).not.toHaveAttribute('src', /\.gif/);
  await expect(panelOf(page).getByRole('button', { name: 'Play the animation' })).toBeVisible();
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('Weedy stands still until somebody presses play', async ({ page }) => {
    const gifs = recordGifs(page);
    await openDemo(page);
    await page.waitForLoadState('networkidle');
    expect(gifs).toEqual([]);
    await panelOf(page).getByRole('button', { name: 'Play the animation' }).click();
    await expect(panelOf(page).locator('.w-gif img')).toHaveAttribute('src', /weedy.*\.gif/);
    await panelOf(page).getByRole('button', { name: 'Pause the animation' }).click();
    await expect(panelOf(page).locator('.w-gif img')).not.toHaveAttribute('src', /\.gif/);
  });

  test('all changes show at once', async ({ page }) => {
    await openDemo(page);
    await fillAndNext(page, KICKOFF);
    await expect(card(page)).toBeVisible();
    await expect(page.locator('.is-coming')).toHaveCount(0);
    expect(await page.locator('[data-part="page"] .is-lit').count()).toBeGreaterThan(8);
  });
});

test('no sideways scroll at any width, in the main states', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  test.setTimeout(90_000);
  const tooWide = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      const parts = ['[data-part="page"]', '#weedy-panel [data-part="body"]', '[data-part="guide"]'].map((name) => document.querySelector(name)!);
      return [root, ...parts].filter((element) => element.scrollWidth > element.clientWidth).map((element) => element.className || element.tagName);
    });
  for (const [width, height] of FRAMES) {
    await page.setViewportSize({ width, height });
    await openDemo(page);
    expect.soft(await tooWide(), `opening screen at ${width}px`).toEqual([]);
    await fillAndNext(page, KICKOFF);
    await expect(card(page)).toBeVisible();
    expect.soft(await tooWide(), `All Done at ${width}px`).toEqual([]);
    await pickDay(page, 'Do it by hand · Implementation');
    await page.getByRole('button', { name: 'Edit Kickoff Date' }).click();
    expect.soft(await tooWide(), `edit mode at ${width}px`).toEqual([]);
    await pickDay(page, 'Write an email · Implementation');
    await fillAndNext(page, ['Opening screen']);
    await expect(panelOf(page).getByRole('group', { name: 'Email message' })).toBeVisible();
    expect.soft(await tooWide(), `email at ${width}px`).toEqual([]);
  }
});

test('the list of cases floats over the panel, inside the frame', async ({ page }) => {
  await openDemo(page);
  await panelOf(page).getByRole('combobox', { name: 'Case Selection' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  const box = (await page.locator('#sf-layer').boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
});

test('arrow keys keep the entire highlighted case in the results layer', async ({ page }) => {
  if (isPhone(page)) await page.setViewportSize(SMALL_PHONE);
  await openDemo(page);
  const search = panelOf(page).getByRole('combobox', { name: 'Case Selection' });
  await search.click();
  const options = page.getByRole('listbox').getByRole('option');
  await expect(options).toHaveCount(6);
  const bodyScroll = () => panelOf(page).locator('[data-part="body"]').evaluate((body) => body.scrollTop);
  const before = await bodyScroll();
  const checkResult = async (index: number) => {
    const option = options.nth(index);
    await expect(search).toHaveAttribute('aria-activedescendant', (await option.getAttribute('id'))!);
    await expect(option).toHaveAttribute('aria-selected', 'true');
    await expect(option).toBeInViewport({ ratio: 1 });
    expect(await bodyScroll()).toBe(before);
  };
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
  await checkResult(5);
  await page.keyboard.press('ArrowDown');
  await checkResult(0);
  await page.keyboard.press('ArrowUp');
  await checkResult(5);
});

test('the 278px sheet keeps its phone layout when the shared stylesheet loads last', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.setViewportSize(SMALL_PHONE);
  await openDemo(page);
  await page.addStyleTag({ path: 'src/demos/salesforce/salesforce.css' });
  const layout = await page.evaluate(() => {
    const input = (id: string) => {
      const { height, fontSize } = getComputedStyle(document.getElementById(id)!);
      return { height, fontSize };
    };
    return {
      sheet: document.getElementById('weedy-panel')!.getBoundingClientRect().width,
      columns: getComputedStyle(document.querySelector('.sf-facts')!).gridTemplateColumns.split(' ').length,
      job: input('w-home-option'),
      search: input('w-home-case'),
    };
  });
  const field = { height: '44px', fontSize: '16px' };
  expect(layout).toEqual({ sheet: 278, columns: 2, job: field, search: field });
});

test('on a phone, Tab never lands under the open sheet, and Minimize gives the record back', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  const behind = page.locator('[data-part="page"]');
  const hiddenStops = async () => {
    const found: string[] = [];
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let press = 0; press < 90; press += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        if (element === document.body) return null;
        const { left, top, width, height } = element.getBoundingClientRect();
        const seen = document.elementFromPoint(left + width / 2, top + height / 2);
        const name = element.getAttribute('aria-label') ?? element.textContent!.trim().slice(0, 30);
        return { name, isSeen: Boolean(seen && (element.contains(seen) || seen.contains(element) || seen.closest('label')?.contains(element))) };
      });
      if (!stop) break;
      if (!stop.isSeen) found.push(stop.name);
    }
    return found;
  };
  for (const size of [SMALL_PHONE, PHONE]) {
    await page.setViewportSize(size);
    await openDemo(page);
    expect(await hiddenStops(), `opening screen at ${size.width}`).toEqual([]);
    await fillAndNext(page, KICKOFF);
    await expect(card(page)).toBeVisible();
    expect(await hiddenStops(), `thank-you screen at ${size.width}`).toEqual([]);
    await page.getByRole('button', { name: 'Contacts', exact: true }).click();
    expect(await hiddenStops(), `Contacts at ${size.width}`).toEqual([]);

    await page.getByRole('button', { name: 'Minimize Contacts' }).click();
    await behind.getByRole('button', { name: 'Edit', exact: true }).focus();
    await expect(behind.getByRole('button', { name: 'Edit', exact: true })).toBeFocused();
    await page.locator('summary[aria-label="App Launcher"]').focus();
    await expect(page.locator('summary[aria-label="App Launcher"]')).toBeFocused();
  }
});

test('the record behind the panel follows the frame across the phone width', async ({ page }) => {
  test.skip(isPhone(page), 'sets its own sizes');
  await page.setViewportSize(DESKTOP);
  await openDemo(page);
  const behind = page.locator('[data-part="page"]');
  const editButton = behind.getByRole('button', { name: 'Edit', exact: true });
  await editButton.focus();
  await expect(editButton).toBeFocused();
  await page.setViewportSize(PHONE);
  await expect(behind).toHaveJSProperty('inert', true);
  await expect(panelOf(page).locator('[data-part="body"]')).toBeFocused();
  await page.setViewportSize(DESKTOP);
  await expect(behind).toHaveJSProperty('inert', false);
  await expect(page.locator('[data-part="nav"]')).toHaveJSProperty('inert', false);
});

test('Minimize, Clear, the calendar, and the pencils are 44 px each way on a phone', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  const small = (selector: string) =>
    page.locator(selector).evaluateAll((all) =>
      all
        .filter((one) => (one as HTMLElement).checkVisibility())
        .map((one) => ({ name: one.getAttribute('aria-label'), box: one.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ name, box }) => `${name} ${box.width} by ${box.height}`),
    );
  for (const size of [SMALL_PHONE, PHONE]) {
    await page.setViewportSize(size);
    await openDemo(page);
    await page.getByRole('button', { name: 'Fill it in for me' }).click();
    expect.soft(await small('[data-action="minimize"], [data-clear]')).toEqual([]);
    await fillAndNext(page, KICKOFF.slice(0, 2));
    await expect(panelOf(page)).toContainText('Kickoff Status');
    expect.soft(await small('[data-calendar]')).toEqual([]);
    await page.getByRole('button', { name: 'Minimize Weedy' }).click();
    expect.soft(await small('.sf-pencil')).toEqual([]);
    const overlaps = await page.locator('.sf-pencil').evaluateAll((all) => {
      const boxes = all.map((one) => one.getBoundingClientRect()).filter(({ height }) => height > 0);
      return boxes.filter((a, at) => boxes.some((b, other) => other > at && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length;
    });
    expect.soft(overlaps).toBe(0);
  }
});

test('tap targets are large enough on a phone', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await openDemo(page);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.guide button, .guide select, .sf-panel:not([hidden]) :is(button, select, input), .sf-utility button')]
      .filter((element) => element.offsetParent)
      .map((element) => ({ name: element.getAttribute('aria-label') ?? element.textContent!.trim().slice(0, 20), height: element.getBoundingClientRect().height }))
      .filter(({ height }) => height < 41),
  );
  expect(small).toEqual([]);
  expect(await page.locator('#w-home-case').evaluate((input) => parseFloat(getComputedStyle(input).fontSize))).toBeGreaterThanOrEqual(16);
});

test('the first load is light, has no GIF, and never moves', async ({ page }) => {
  const { gzipBytes, files } = await demoWeight('dist', 'demos/weedy/index.html');
  expect(files.filter((file) => file.endsWith('.gif'))).toEqual([]);
  expect(gzipBytes).toBeLessThanOrEqual(MAX_FIRST_LOAD);

  await delayScripts(page);
  await page.goto(DEMO);
  await expect(page.locator('#weedy')).toHaveAttribute('data-ready', '');
  expect(await layoutShift(page)).toBe(0);
  await expect(panelOf(page).locator('.w-gif img')).toHaveAttribute('src', /weedy.*\.gif/);
  const { loadedAt, gifAt } = await page.evaluate(() => ({
    loadedAt: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventStart,
    gifAt: performance.getEntriesByType('resource').filter(({ name }) => name.includes('.gif')).map(({ startTime }) => startTime),
  }));
  expect(gifAt).toHaveLength(1);
  expect(gifAt[0]).toBeGreaterThanOrEqual(loadedAt);
});

test('the project page has all its parts, and the demo runs in its frame', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/work/weedy/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Weedy');
  await expect(page.locator('.breadcrumb')).toContainText('Treez');
  await expect(page.locator('.highlight')).toHaveCount(4);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(panelOf(frame)).toContainText("High, I'm Weedy!");
  await expect(panelOf(frame).getByLabel('What can I help you with?')).toBeVisible();
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});
