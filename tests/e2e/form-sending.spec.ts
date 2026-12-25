import { expect, test, type Locator, type Page } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { CHECK_EMAIL, MIN_FILL_MS } from '../../src/lib/form-rules';
import {
  FAILED, INQUIRER, LINKEDIN, SERVICE_PAGE, THANKS, UNSURE, answerWith, expectTyped, fillIn, holdAnswer, inquiryButton,
  inquiryDialog, openInquiry, sayNo, sayYes, sendButton,
} from './helpers/inquiry-form';

test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');

const FORM_ID = /^[0-9a-f]{32}$/;

const FAILURES: Record<string, { fail: Parameters<typeof answerWith>[1]; says: string; isOffline?: true }> = {
  'the Worker says no': { fail: sayNo, says: FAILED },
  'the visitor is offline': { fail: (route) => route.abort('internetdisconnected'), says: FAILED, isOffline: true },
  'something else answers': {
    fail: (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Welcome</h1>' }),
    says: FAILED,
  },
  'the answer gets lost': { fail: (route) => route.abort('connectionreset'), says: UNSURE },
  'a gateway error comes back': {
    fail: (route) => route.fulfill({ status: 524, contentType: 'text/html', body: '<h1>A timeout occurred</h1>' }),
    says: UNSURE,
  },
  'the answer is cut short': {
    fail: (route) => route.fulfill({ contentType: 'application/json', body: '{"ok":tr' }),
    says: UNSURE,
  },
  'the Worker is still sending it': { fail: (route) => route.fulfill({ status: 409, json: { ok: false } }), says: UNSURE },
};
for (const [reason, { fail, says, isOffline }] of Object.entries(FAILURES)) {
  test(`when ${reason}, everything typed stays and a retry works`, async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const bodies = await answerWith(page, (route, count) => (count === 1 ? fail(route, count) : sayYes(route)));
    const dialog = await openInquiry(page);
    await fillIn(dialog);
    if (isOffline) await context.setOffline(true);
    await sendButton(dialog).click();
    const alert = dialog.getByRole('alert');
    await expect(alert).toHaveText(says);
    if (isOffline) await context.setOffline(false);
    await expect(alert.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', LINKEDIN);
    await expect(alert.getByRole('link')).toHaveAttribute('target', '_blank');
    await expectTyped(dialog);
    const retry = sendButton(dialog);
    await expect(retry).toBeInViewport({ ratio: 1 });
    await retry.click();
    await expect(dialog.getByText(THANKS)).toBeVisible();
    expect(bodies).toHaveLength(2);
    expect(bodies[0]!.id).toMatch(FORM_ID);
    expect(bodies[1]!.id).toBe(bodies[0]!.id);
  });
}

test('after a lost answer, no later failure says that it didn’t send, until one goes through', async ({ page, context }) => {
  const later: Parameters<typeof answerWith>[1][] = [
    (route) => route.abort('connectionreset'),
    (route) => route.abort('internetdisconnected'),
    (route) => route.fulfill({ status: 429, json: { ok: false } }),
    sayNo,
    (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Welcome</h1>' }),
    sayYes,
    sayNo,
  ];
  const bodies = await answerWith(page, (route, count) => later[count - 1]!(route, count));
  const dialog = await openInquiry(page);
  const send = sendButton(dialog);
  await fillIn(dialog);
  for (let i = 1; i <= 5; i += 1) {
    await context.setOffline(i === 2);
    await send.click();
    await expect.poll(() => bodies.length, `try ${i}`).toBe(i);
    await expect(dialog.getByRole('alert'), `try ${i}`).toHaveText(UNSURE);
  }
  await send.click();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  expect(new Set(bodies.map(({ id }) => id)).size).toBe(1);

  await dialog.getByRole('button', { name: 'Close' }).click();
  await inquiryButton(page).click();
  await fillIn(dialog);
  await send.click();
  await expect(dialog.getByRole('alert')).toHaveText(FAILED);
});

test('a changed form is a new inquiry, not a retry', async ({ page }) => {
  const bodies = await answerWith(page, (route, count) => (count === 2 ? sayYes(route) : sayNo(route)));
  const dialog = await openInquiry(page);
  const send = sendButton(dialog);
  await fillIn(dialog);
  await send.click();
  await expect(dialog.getByRole('alert')).toHaveText(FAILED);
  await dialog.getByLabel('Email').fill('dana.lee@example.com');
  await send.click();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await inquiryButton(page).click();
  await fillIn(dialog, { ...INQUIRER, Email: 'dana.lee@example.com' });
  await send.click();
  await expect(dialog.getByRole('alert')).toHaveText(FAILED);
  expect(new Set(bodies.map(({ id }) => id)).size).toBe(3);
});

test('an address that only Cloudflare refuses gets the words about the email', async ({ page }) => {
  await answerWith(page, (route, count) =>
    count === 1 ? route.fulfill({ status: 422, json: { ok: false } }) : sayYes(route));
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  await sendButton(dialog).click();
  const email = dialog.getByLabel('Email');
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription(CHECK_EMAIL);
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expectTyped(dialog);
  await email.fill('dana.lee@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid');
  await email.press('Enter');
  await expect(dialog.getByText(THANKS)).toBeVisible();
});

test('a visitor who is faster than the bot limit still gets through', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await fillIn(dialog, { Name: 'Dana Lee', Email: 'dana@example.com', 'Project description': 'Hi.' });
  await dialog.getByLabel('Email').press('Enter');
  await expect(dialog.getByRole('button', { name: 'Sending…' })).toBeVisible();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  expect(bodies[0]!.elapsedMs).toBeGreaterThanOrEqual(MIN_FILL_MS);
});

test.describe('the wait before a send', () => {
  const CORRECTED = { ...INQUIRER, Email: 'dana.lee@example.com' };

  async function pressSendEarly(page: Page, { headStartMs = 1_000 } = {}) {
    await page.clock.install({ time: new Date('2026-12-21T12:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-21T12:00:01Z'));
    await page.goto(SERVICE_PAGE);
    await page.clock.runFor(headStartMs);
    await inquiryButton(page).click();
    const dialog = inquiryDialog(page);
    await fillIn(dialog);
    await sendButton(dialog).click();
    await expect(dialog.getByRole('button', { name: 'Sending…' })).toBeVisible();
    return dialog;
  }

  async function waitPastTheLimit(page: Page) {
    await page.clock.runFor(MIN_FILL_MS * 2);
    await page.waitForTimeout(500);
  }

  test('Cancel after an edit sends nothing, and the edit stays', async ({ page }) => {
    const bodies = await answerWith(page, sayYes);
    const dialog = await pressSendEarly(page);
    await dialog.getByLabel('Email').fill(CORRECTED.Email);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await waitPastTheLimit(page);
    expect(bodies).toEqual([]);
    await inquiryButton(page).click();
    await expectTyped(dialog, CORRECTED);
    await expect(sendButton(dialog)).toBeVisible();
  });

  const CLOSES: Record<string, (dialog: Locator) => Promise<void>> = {
    Cancel: (dialog) => dialog.getByRole('button', { name: 'Cancel' }).click(),
    Escape: (dialog) => dialog.page().keyboard.press('Escape'),
  };
  for (const [way, close] of Object.entries(CLOSES)) {
    test(`${way} alone sends nothing, and the next Send works`, async ({ page }) => {
      const bodies = await answerWith(page, sayYes);
      const dialog = await pressSendEarly(page);
      await close(dialog);
      await expect(dialog).toBeHidden();
      await waitPastTheLimit(page);
      expect(bodies).toEqual([]);

      await inquiryButton(page).click();
      await expectTyped(dialog);
      await sendButton(dialog).click();
      await expect(dialog.getByText(THANKS)).toBeVisible();
      expect(bodies).toHaveLength(1);
    });
  }

  test('a close that the browser has not announced yet still stops the send', async ({ page }) => {
    const bodies = await answerWith(page, sayYes);
    const dialog = await pressSendEarly(page, { headStartMs: 0 });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await waitPastTheLimit(page);
    expect(bodies).toEqual([]);
  });

  test('an edit stops the send, and the next Send sends the edit', async ({ page }) => {
    const bodies = await answerWith(page, sayYes);
    const dialog = await pressSendEarly(page);
    await dialog.getByLabel('Email').fill(CORRECTED.Email);
    await expect(sendButton(dialog)).toBeVisible();
    await waitPastTheLimit(page);
    expect(bodies).toEqual([]);

    await sendButton(dialog).click();
    await expect(dialog.getByText(THANKS)).toBeVisible();
    expect(bodies.map(({ email }) => email)).toEqual([CORRECTED.Email]);
  });

  test('once the inquiry is on its way, the fields lock and Cancel becomes Close', async ({ page }) => {
    const { bodies, release } = await holdAnswer(page, sayNo);
    const dialog = await pressSendEarly(page);
    await page.clock.runFor(MIN_FILL_MS);
    await expect.poll(() => bodies.length).toBe(1);
    for (const label of Object.keys(INQUIRER)) await expect(dialog.getByLabel(label), label).not.toBeEditable();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveCount(0);

    release();
    await expect(dialog.getByRole('alert')).toHaveText(FAILED);
    for (const label of Object.keys(INQUIRER)) await expect(dialog.getByLabel(label), label).toBeEditable();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expectTyped(dialog);
  });
});
