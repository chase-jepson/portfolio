import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import {
  INQUIRER, LINKEDIN, MESSAGE, answerWith, expectTyped, fillIn, inquiryButton, openInquiry, sayNo, sayYes, sendButton,
} from './helpers/inquiry-form';

test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');

const HINT = 'The link opens in a new tab, and copies a message for you to paste.';
const COPIED = 'The message is copied. Paste it when you write to me on LinkedIn.';
const BLOCKED = 'Your browser didn’t copy the message. Copy it here, then press LinkedIn again:';
const MIN_TAP_PX = 44;

const linkIn = (dialog: Locator) => dialog.getByRole('alert').getByRole('link', { name: 'LinkedIn' });
const textToPaste = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Your message' });
const send = (dialog: Locator) => sendButton(dialog).click();
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

async function openFailedForm(page: Page, context: BrowserContext, answer = sayNo) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
  await answerWith(page, (route, count) => (count === 1 ? sayNo(route) : answer(route)));
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  await send(dialog);
  await expect(linkIn(dialog)).toBeVisible();
  return dialog;
}

const BLOCKS: Record<string, (page: Page) => Promise<unknown>> = {
  'blocks copying': (page) => page.addInitScript(() => void (document.execCommand = () => false)),
  'has no copy command': (page) => page.addInitScript(() => void ((document as any).execCommand = undefined)),
};
const blockCopying = BLOCKS['blocks copying']!;

test('the link says what it does before anyone uses it', async ({ page, context }) => {
  const dialog = await openFailedForm(page, context);
  await expect(dialog.getByRole('status')).toHaveText(HINT);
  await expect(linkIn(dialog)).toHaveAccessibleDescription(HINT);
  await expect(textToPaste(dialog)).toBeHidden();
});

const WAYS: Record<string, (link: Locator) => Promise<void>> = {
  'a click': (link) => link.click(),
  'the Enter key': (link) => link.press('Enter'),
};
for (const [way, use] of Object.entries(WAYS)) {
  test(`${way} copies the message, opens LinkedIn in a new tab, and says so`, async ({ page, context }) => {
    const dialog = await openFailedForm(page, context);
    const link = linkIn(dialog);
    const newTab = context.waitForEvent('page');
    await use(link);
    await expect(await newTab).toHaveURL(LINKEDIN);

    await page.bringToFront();
    expect(await clipboard(page)).toBe(MESSAGE);
    const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap(({ types }) => types));
    expect(types).toEqual(['text/plain']);
    await expect(dialog.getByRole('status')).toHaveText(COPIED);
    await expect(dialog.getByRole('status')).toBeInViewport({ ratio: 1 });
    await expect(textToPaste(dialog)).toBeHidden();
    await expect(link).toBeFocused();
    await expect(link).toHaveAccessibleDescription(COPIED);
    await expectTyped(dialog);
    expect(context.pages()).toHaveLength(2);
  });
}

test('the visitor’s own copying still works afterwards', async ({ page, context }) => {
  const dialog = await openFailedForm(page, context);
  await linkIn(dialog).click();
  await page.bringToFront();
  await expect(dialog.getByRole('status')).toHaveText(COPIED);
  await dialog.getByLabel('Name').selectText();
  await page.keyboard.press('ControlOrMeta+c');
  await expect.poll(() => clipboard(page)).toBe(INQUIRER.Name);
});

for (const [name, block] of Object.entries(BLOCKS)) {
  test(`a browser that ${name} shows the message first, ready to select, and the next press opens LinkedIn`, async ({
    page,
    context,
  }) => {
    await block(page);
    await page.setViewportSize({ width: 320, height: 568 });
    const dialog = await openFailedForm(page, context);
    await page.evaluate(() => addEventListener('click', (event) => void ((window as any).isHeld = event.defaultPrevented)));
    const isHeld = () => page.evaluate(() => (window as any).isHeld);
    await linkIn(dialog).click();
    expect(await isHeld(), 'the first press opens nothing').toBe(true);
    await expect(dialog.getByRole('status')).toHaveText(BLOCKED);
    const text = textToPaste(dialog);
    await expect(text).toHaveValue(MESSAGE);
    await expect(text).toHaveJSProperty('readOnly', true);
    await expect(text).toBeInViewport({ ratio: 1 });

    await expect(linkIn(dialog)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(text).toBeFocused();
    const box = await text.evaluate((element: HTMLTextAreaElement) => ({
      selected: element.value.slice(element.selectionStart, element.selectionEnd),
      height: element.offsetHeight,
      font: parseFloat(getComputedStyle(element).fontSize),
      sideways: element.closest('dialog')!.scrollWidth - element.closest('dialog')!.clientWidth,
    }));
    expect(box).toMatchObject({ selected: MESSAGE, sideways: 0 });
    expect(box.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
    expect(box.font).toBeGreaterThanOrEqual(16);

    const newTab = context.waitForEvent('page');
    await linkIn(dialog).click();
    await expect(await newTab).toHaveURL(LINKEDIN);
    await page.bringToFront();
    await expect(textToPaste(dialog)).toBeVisible();
    await expectTyped(dialog);
  });
}

test('another try starts clean', async ({ page, context }) => {
  await blockCopying(page);
  const dialog = await openFailedForm(page, context);
  await linkIn(dialog).click();
  await expect(textToPaste(dialog)).toBeVisible();
  await send(dialog);
  await expect(dialog.getByRole('status')).toHaveText(HINT);
  await expect(textToPaste(dialog)).toBeHidden();
});

test('a retry that works leaves nothing about LinkedIn', async ({ page, context }) => {
  const dialog = await openFailedForm(page, context, sayYes);
  await linkIn(dialog).click();
  await page.bringToFront();
  await send(dialog);
  await expect(dialog.getByText('Thanks, Dana.')).toBeFocused();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await inquiryButton(page).click();
  await expect(dialog.getByRole('status')).toHaveText('');
  await expect(dialog.getByText('LinkedIn')).toHaveCount(0);
});
